'use server';

import crypto from 'node:crypto';
import { createServerAdminClient } from '@/lib/db/supabase-server';
import { DEVICE_COOKIE_NAME } from '@/lib/lists/snapshot';
import { getClientIp } from '@/lib/utils/client-ip';
import { hashToken } from '@/lib/utils/crypto';
import { checkRateLimit } from '@/lib/utils/rate-limit';
import {
  FeatureSuggestionInput,
  featureSuggestionSchema,
} from '@/lib/utils/validation';
import { cookies } from 'next/headers';

export interface SuggestFeatureResult {
  success: boolean;
  slipNumber?: number;
  error?: string;
}

export interface ToggleVoteResult {
  success: boolean;
  voted?: boolean;
  votes?: number;
  error?: string;
}

async function getOrMintDeviceHash(): Promise<string> {
  const cookieStore = await cookies();
  let deviceId = cookieStore.get(DEVICE_COOKIE_NAME)?.value;
  if (!deviceId || deviceId.length < 16) {
    deviceId = `dv_${crypto.randomBytes(24).toString('hex')}`;
    cookieStore.set(DEVICE_COOKIE_NAME, deviceId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return hashToken(deviceId);
}

export async function suggestFeature(
  rawInput: FeatureSuggestionInput
): Promise<SuggestFeatureResult> {
  try {
    // 1. Rate limit by IP: max 8 suggestions per hour
    const clientIp = await getClientIp();
    const rateLimit = checkRateLimit(`suggest:${clientIp}`, {
      limit: 8,
      windowMs: 60 * 60 * 1000,
    });

    if (!rateLimit.allowed) {
      return {
        success: false,
        error: 'You have sent several suggestions recently. Please try again later.',
      };
    }

    // 2. Validate payload
    const parsed = featureSuggestionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || 'Please check your suggestion and try again.',
      };
    }

    const { category, message, authorName, contact, pagePath } = parsed.data;
    const deviceTokenHash = await getOrMintDeviceHash();

    // 3. Persist suggestion
    const supabase = createServerAdminClient();
    const { data, error } = await supabase
      .from('feature_requests')
      .insert({
        category,
        message,
        author_name: authorName || null,
        contact: contact || null,
        page_path: pagePath || null,
        device_token_hash: deviceTokenHash,
      })
      .select('id')
      .single();

    if (error || !data) {
      console.error('Database error in suggestFeature:', error);
      return {
        success: false,
        error: 'Could not save your suggestion right now. Please try again.',
      };
    }

    // 4. Cast initial vote from the author's device (best-effort)
    try {
      await supabase
        .from('feature_request_votes')
        .insert({ request_id: data.id, device_token_hash: deviceTokenHash });
    } catch {
      // Ignore best-effort vote errors
    }

    return {
      success: true,
      slipNumber: Number(data.id),
    };
  } catch (err) {
    console.error('Unexpected error in suggestFeature:', err);
    return {
      success: false,
      error: 'An unexpected error occurred. Please try again.',
    };
  }
}

export async function toggleFeatureVote(requestId: number): Promise<ToggleVoteResult> {
  try {
    if (!Number.isInteger(requestId) || requestId <= 0) {
      return { success: false, error: 'Invalid suggestion.' };
    }

    const clientIp = await getClientIp();
    const rateLimit = checkRateLimit(`vote:${clientIp}`, {
      limit: 60,
      windowMs: 60 * 1000,
    });
    if (!rateLimit.allowed) {
      return { success: false, error: 'Slow down a moment before voting again.' };
    }

    const deviceTokenHash = await getOrMintDeviceHash();
    const supabase = createServerAdminClient();

    const { data: existing } = await supabase
      .from('feature_request_votes')
      .select('request_id')
      .eq('request_id', requestId)
      .eq('device_token_hash', deviceTokenHash)
      .maybeSingle();

    let voted = false;
    if (existing) {
      await supabase
        .from('feature_request_votes')
        .delete()
        .eq('request_id', requestId)
        .eq('device_token_hash', deviceTokenHash);
      voted = false;
    } else {
      const { error: insertError } = await supabase
        .from('feature_request_votes')
        .insert({ request_id: requestId, device_token_hash: deviceTokenHash });
      if (insertError && insertError.code !== '23505') {
        console.error('Error toggling feature vote:', insertError);
        return { success: false, error: 'Could not save vote.' };
      }
      voted = true;
    }

    const { count } = await supabase
      .from('feature_request_votes')
      .select('*', { count: 'exact', head: true })
      .eq('request_id', requestId);

    return {
      success: true,
      voted,
      votes: count ?? 0,
    };
  } catch (err) {
    console.error('Unexpected error in toggleFeatureVote:', err);
    return { success: false, error: 'Could not save vote.' };
  }
}
