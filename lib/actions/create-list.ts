'use server';

import { createServerAdminClient } from '@/lib/db/supabase-server';
import {
  generateAccessCode,
  generateManagementToken,
  generatePublicId,
  hashToken,
  normalizeName,
} from '@/lib/utils/crypto';
import { checkRateLimit } from '@/lib/utils/rate-limit';
import { CreateListInput, createListSchema } from '@/lib/utils/validation';
import { normalizeConfig } from '@/lib/lists/logic';
import { getClientIp } from '@/lib/utils/client-ip';

export interface CreateListResult {
  success: boolean;
  publicId?: string;
  managementToken?: string;
  accessCode?: string | null;
  seeded?: number;
  error?: string;
}

export async function createList(rawInput: CreateListInput): Promise<CreateListResult> {
  try {
    // 1. Rate limiting by IP: max 15 lists per hour
    const clientIp = await getClientIp();
    const rateLimit = checkRateLimit(`create:${clientIp}`, {
      limit: 15,
      windowMs: 60 * 60 * 1000,
    });

    if (!rateLimit.allowed) {
      return {
        success: false,
        error: 'Too many lists created from this network. Please wait a while before creating another.',
      };
    }

    // 2. Validate input
    const parsed = createListSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || 'Invalid input data',
      };
    }

    const {
      kind,
      config: rawConfig,
      creatorName,
      title,
      description,
      maxEntries,
      allowSelfRemoval,
      onePerDevice,
      requireAccessCode,
      customAccessCode,
      expiresAt,
      seedNames,
    } = parsed.data;

    const config = normalizeConfig(kind, rawConfig);

    // 3. Generate short ID & compact management token
    const managementToken = generateManagementToken();
    const managementTokenHash = hashToken(managementToken);

    let accessCode: string | null = null;
    if (requireAccessCode) {
      accessCode =
        customAccessCode && customAccessCode.length >= 3
          ? customAccessCode.toUpperCase()
          : generateAccessCode(5);
    }

    // Capacity applies to Open Lists (signup); Claim Lists (slots) cap per item
    const effectiveMax = kind === 'signup' ? maxEntries || null : null;

    // 4. Insert into database (retry on rare 5-char public_id collision)
    const supabase = createServerAdminClient();
    let publicId = '';
    let insertError: { code?: string } | null = null;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      publicId = generatePublicId(5);
      const { error } = await supabase.from('lists').insert({
        public_id: publicId,
        kind,
        config,
        creator_name: creatorName.trim(),
        title: title.trim(),
        description: description?.trim() || null,
        access_code: accessCode,
        management_token_hash: managementTokenHash,
        max_entries: effectiveMax,
        allow_duplicates: false,
        allow_self_removal: allowSelfRemoval,
        one_per_device: onePerDevice,
        status: 'ACTIVE',
        expires_at: expiresAt || null,
      });

      insertError = error;
      if (!error || error.code !== '23505') break;
    }

    if (insertError) {
      console.error('Database error in createList:', insertError);
      return {
        success: false,
        error: 'Failed to create list. Please try again.',
      };
    }

    // 5. Seed names pasted from an existing WhatsApp chain (sign-up lists only).
    //    Goes through the same atomic RPC so capacity & duplicate rules hold.
    let seeded = 0;
    if (kind === 'signup' && seedNames && seedNames.length > 0) {
      const organizerHash = hashToken(`organizer:${managementToken}`);
      for (const name of seedNames) {
        const { data, error } = await supabase.rpc('add_list_entry', {
          p_public_id: publicId,
          p_name: name.trim(),
          p_normalized_name: normalizeName(name),
          p_participant_token_hash: organizerHash,
        });
        if (error) {
          console.error('Seed insert failed:', error);
          break;
        }
        if (data?.success) seeded += 1;
        else if (data?.error === 'LIST_FULL') break;
      }
    }

    return {
      success: true,
      publicId,
      managementToken,
      accessCode,
      seeded,
    };
  } catch (err) {
    console.error('Unexpected error in createList:', err);
    return {
      success: false,
      error: 'An unexpected server error occurred.',
    };
  }
}
