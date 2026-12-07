'use server';

import { createServerAdminClient } from '@/lib/db/supabase-server';
import { hashToken, normalizeName, secureCompare } from '@/lib/utils/crypto';
import { UpdateListInput, updateListSchema } from '@/lib/utils/validation';
import { isListKind, normalizeConfig, parsePastedList } from '@/lib/lists/logic';
import { ListConfig, ListKind } from '@/lib/types';

export interface ManageListResult {
  success: boolean;
  error?: string;
}

interface ManagedList {
  id: string;
  public_id: string;
  status: string;
  kind: ListKind;
  config: ListConfig;
}

/**
 * Verifies that the provided management token matches the list.
 */
async function verifyManager(publicId: string, managementToken: string) {
  const supabase = createServerAdminClient();
  const { data: list, error } = await supabase
    .from('lists')
    .select('id, public_id, management_token_hash, status, kind, config')
    .eq('public_id', publicId)
    .maybeSingle();

  if (error || !list || list.status === 'DELETED' || !managementToken) {
    return { authorized: false as const, list: null };
  }

  const authorized = secureCompare(hashToken(managementToken), list.management_token_hash);
  if (!authorized) return { authorized: false as const, list: null };

  const kind: ListKind = isListKind(list.kind) ? list.kind : 'signup';
  const managed: ManagedList = {
    id: list.id,
    public_id: list.public_id,
    status: list.status,
    kind,
    config: normalizeConfig(kind, list.config),
  };
  return { authorized: true as const, list: managed };
}

/**
 * Updates list details (title, description, capacity, deadline, status, mode settings).
 */
export async function updateList(
  publicId: string,
  managementToken: string,
  updates: UpdateListInput
): Promise<ManageListResult> {
  try {
    const { authorized, list } = await verifyManager(publicId, managementToken);
    if (!authorized || !list) {
      return { success: false, error: 'Invalid management token.' };
    }

    const parsed = updateListSchema.safeParse(updates);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || 'Invalid update parameters.',
      };
    }

    const supabase = createServerAdminClient();
    const updatePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (parsed.data.title !== undefined) updatePayload.title = parsed.data.title;
    if (parsed.data.description !== undefined) updatePayload.description = parsed.data.description;
    if (parsed.data.maxEntries !== undefined) updatePayload.max_entries = parsed.data.maxEntries;
    if (parsed.data.expiresAt !== undefined) updatePayload.expires_at = parsed.data.expiresAt;
    if (parsed.data.status !== undefined) updatePayload.status = parsed.data.status;
    if (parsed.data.onePerDevice !== undefined) {
      updatePayload.one_per_device = parsed.data.onePerDevice;
    }

    if (parsed.data.config !== undefined) {
      const nextConfig = normalizeConfig(list.kind, { ...list.config, ...parsed.data.config });

      // Never orphan claims: a slot that people already picked cannot be removed.
      if (list.kind === 'slots') {
        if (!nextConfig.slots || nextConfig.slots.length === 0) {
          return { success: false, error: 'Keep at least one item.' };
        }
        const nextKeys = new Set(nextConfig.slots.map((s) => s.key));
        const removed = (list.config.slots ?? []).filter((s) => !nextKeys.has(s.key));
        if (removed.length > 0) {
          const { count } = await supabase
            .from('list_entries')
            .select('id', { count: 'exact', head: true })
            .eq('list_id', list.id)
            .in(
              'slot_key',
              removed.map((s) => s.key)
            );
          if (count && count > 0) {
            return {
              success: false,
              error: 'You can’t delete a slot someone has already picked. Remove their entry first.',
            };
          }
        }
      }
      updatePayload.config = nextConfig;
    }

    const { error: updateError } = await supabase
      .from('lists')
      .update(updatePayload)
      .eq('id', list.id);

    if (updateError) {
      console.error('Error updating list:', updateError);
      return { success: false, error: 'Failed to update list.' };
    }

    return { success: true };
  } catch (err) {
    console.error('Unexpected error in updateList:', err);
    return { success: false, error: 'An unexpected error occurred.' };
  }
}

export interface BulkAddResult extends ManageListResult {
  added?: number;
  skipped?: number;
}

/**
 * Organizer pastes names straight from the group chat ("1. Ada\n2. Tunde ...").
 * Each name goes through the atomic RPC so capacity & duplicate rules still hold.
 */
export async function bulkAddEntries(
  publicId: string,
  managementToken: string,
  pastedText: string
): Promise<BulkAddResult> {
  try {
    const { authorized, list } = await verifyManager(publicId, managementToken);
    if (!authorized || !list) {
      return { success: false, error: 'Invalid management token.' };
    }
    if (list.kind !== 'signup') {
      return { success: false, error: 'Paste import is available for sign-up lists.' };
    }

    const names = parsePastedList(pastedText, 300);
    if (names.length === 0) {
      return { success: false, error: 'No names found in what you pasted.' };
    }

    const supabase = createServerAdminClient();
    const organizerHash = hashToken(`organizer:${managementToken}`);
    let added = 0;
    let skipped = 0;
    let fullError: string | undefined;

    for (const name of names) {
      const { data, error } = await supabase.rpc('add_list_entry', {
        p_public_id: publicId,
        p_name: name,
        p_normalized_name: normalizeName(name),
        p_participant_token_hash: organizerHash,
      });
      if (error) {
        console.error('Bulk add RPC error:', error);
        return { success: added > 0, added, skipped, error: 'Database error while importing.' };
      }
      if (data?.success) {
        added += 1;
      } else if (data?.error === 'LIST_FULL') {
        fullError = 'The list filled up before every name could be added.';
        skipped += names.length - added - skipped;
        break;
      } else if (data?.error === 'LIST_CLOSED' || data?.error === 'LIST_EXPIRED') {
        return { success: false, error: 'Re-open the list before importing names.' };
      } else {
        skipped += 1;
      }
    }

    return { success: true, added, skipped, error: fullError };
  } catch (err) {
    console.error('Unexpected error in bulkAddEntries:', err);
    return { success: false, error: 'An unexpected error occurred.' };
  }
}

/**
 * Soft-deletes a list.
 */
export async function deleteList(
  publicId: string,
  managementToken: string
): Promise<ManageListResult> {
  try {
    const { authorized, list } = await verifyManager(publicId, managementToken);
    if (!authorized || !list) {
      return { success: false, error: 'Invalid management token.' };
    }

    const supabase = createServerAdminClient();
    const { error: deleteError } = await supabase
      .from('lists')
      .update({ status: 'DELETED', updated_at: new Date().toISOString() })
      .eq('id', list.id);

    if (deleteError) {
      console.error('Error deleting list:', deleteError);
      return { success: false, error: 'Failed to delete list.' };
    }

    return { success: true };
  } catch (err) {
    console.error('Unexpected error in deleteList:', err);
    return { success: false, error: 'An unexpected error occurred.' };
  }
}
