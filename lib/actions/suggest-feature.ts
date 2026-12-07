'use server';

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

    // 3. Optional hashed device reference (never raw)
    const cookieStore = await cookies();
    const deviceId = cookieStore.get(DEVICE_COOKIE_NAME)?.value;
    const deviceTokenHash = deviceId ? hashToken(deviceId) : null;

    // 4. Persist suggestion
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
