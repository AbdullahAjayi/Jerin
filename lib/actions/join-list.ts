'use server';

import crypto from 'node:crypto';
import { createServerAdminClient } from '@/lib/db/supabase-server';
import { hashToken, normalizeName, secureCompare } from '@/lib/utils/crypto';
import { checkRateLimit } from '@/lib/utils/rate-limit';
import { JoinListInput, joinListSchema } from '@/lib/utils/validation';
import { AddEntryErrorCode, AddEntryResult } from '@/lib/types';
import {
  accessCookieName,
  DEVICE_COOKIE_NAME,
  expectedAccessToken,
} from '@/lib/lists/snapshot';
import { getClientIp } from '@/lib/utils/client-ip';
import { cookies } from 'next/headers';

const ERROR_MESSAGES: Partial<Record<AddEntryErrorCode, (name: string) => string>> = {
  LIST_CLOSED: () => 'The organizer has closed this list.',
  LIST_EXPIRED: () => 'This list has passed its deadline.',
  LIST_FULL: () => 'This list is full.',
  SLOT_FULL: () => 'Someone just claimed the last spot for that item. Pick another.',
  INVALID_SLOT: () => 'That item no longer exists. Refresh and pick again.',
  INVALID_LINK: () => 'Paste a valid link (starting with https://) to claim this item.',
  DUPLICATE_NAME: (name) => `"${name}" is already on this list.`,
  DEVICE_ALREADY_JOINED: () => 'This device has already submitted an entry on this list.',
};

export async function joinList(rawInput: JoinListInput): Promise<AddEntryResult> {
  try {
    // 1. Validate input schema
    const parsed = joinListSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: 'INVALID_NAME',
        message: parsed.error.issues[0]?.message || 'Please provide a valid name.',
      };
    }

    const { publicId, name, participantToken, accessCode, slotKey, claimUrl } = parsed.data;

    // 2. Rate limiting by IP: max 25 submissions per minute per IP
    const clientIp = await getClientIp();
    const rateLimit = checkRateLimit(`join:${clientIp}`, {
      limit: 25,
      windowMs: 60 * 1000,
    });

    if (!rateLimit.allowed) {
      return {
        success: false,
        error: 'RATE_LIMITED',
        message: 'You are submitting too quickly. Please pause a moment before retrying.',
      };
    }

    const supabase = createServerAdminClient();

    // 3. Verify access code & check list settings
    const { data: listData, error: listError } = await supabase
      .from('lists')
      .select('id, access_code, status, kind, config')
      .eq('public_id', publicId)
      .maybeSingle();

    if (listError || !listData || listData.status === 'DELETED') {
      return {
        success: false,
        error: 'LIST_NOT_FOUND',
        message: 'This list does not exist or has been removed.',
      };
    }

    const cleanClaimUrl = claimUrl?.trim() || null;
    if (
      listData.kind === 'slots' &&
      (listData.config as { requireLink?: boolean } | null)?.requireLink &&
      !cleanClaimUrl
    ) {
      return {
        success: false,
        error: 'INVALID_LINK',
        message: 'Paste a valid link (starting with https://) to claim this item.',
      };
    }

    const cookieStore = await cookies();

    if (listData.access_code) {
      const expectedToken = expectedAccessToken(listData.access_code, publicId);
      const cookieToken = cookieStore.get(accessCookieName(publicId))?.value;

      let codeAuthorized = false;
      if (cookieToken && cookieToken === expectedToken) {
        codeAuthorized = true;
      } else if (
        accessCode &&
        secureCompare(accessCode.toUpperCase(), listData.access_code.toUpperCase())
      ) {
        codeAuthorized = true;
        cookieStore.set(accessCookieName(publicId), expectedToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          path: '/',
          maxAge: 60 * 60 * 24 * 7,
        });
      }

      if (!codeAuthorized) {
        return {
          success: false,
          error: 'INVALID_ACCESS_CODE',
          message: 'This list is protected. Please enter the correct access code.',
        };
      }
    }

    // 4. Read or mint a long-lived HttpOnly device cookie so "one entry per device"
    //    cannot be bypassed just by clearing localStorage or tweaking client requests.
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

    // 5. Call the atomic insertion RPC
    const { data: rpcResult, error: rpcError } = await supabase.rpc('add_list_entry', {
      p_public_id: publicId,
      p_name: name.trim(),
      p_normalized_name: normalizeName(name),
      p_participant_token_hash: hashToken(participantToken),
      p_slot_key: slotKey ?? null,
      p_device_token_hash: hashToken(deviceId),
      p_claim_url: cleanClaimUrl,
    });

    if (rpcError) {
      console.error('RPC Error in add_list_entry:', rpcError);
      return {
        success: false,
        message: 'Could not save your entry due to a database error.',
      };
    }

    if (!rpcResult.success) {
      const code = rpcResult.error as AddEntryErrorCode;
      return {
        success: false,
        error: code,
        message: ERROR_MESSAGES[code]?.(name.trim()) ?? 'Unable to add you to this list.',
      };
    }

    const e = rpcResult.entry;
    return {
      success: true,
      entry: {
        id: e.id,
        name: e.name,
        createdAt: e.created_at,
        isOwn: true,
        slotKey: e.slot_key ?? null,
        claimUrl: e.claim_url ?? null,
      },
      currentCount: rpcResult.current_count,
    };
  } catch (err) {
    console.error('Unexpected error in joinList:', err);
    return {
      success: false,
      message: 'An unexpected server error occurred.',
    };
  }
}
