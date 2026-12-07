'use server';

import { createServerAdminClient } from '@/lib/db/supabase-server';
import { hashToken, secureCompare } from '@/lib/utils/crypto';
import { DEVICE_COOKIE_NAME } from '@/lib/lists/snapshot';
import { cookies } from 'next/headers';

export interface RemoveEntryOptions {
  publicId: string;
  entryId: number;
  participantToken?: string;
  managementToken?: string;
}

export interface RemoveEntryResult {
  success: boolean;
  error?: string;
}

export async function removeEntry({
  publicId,
  entryId,
  participantToken,
  managementToken,
}: RemoveEntryOptions): Promise<RemoveEntryResult> {
  try {
    const supabase = createServerAdminClient();

    // 1. Fetch the list
    const { data: list, error: listError } = await supabase
      .from('lists')
      .select('id, management_token_hash, allow_self_removal, status')
      .eq('public_id', publicId)
      .single();

    if (listError || !list || list.status === 'DELETED') {
      return { success: false, error: 'List not found.' };
    }

    // 2. Fetch the target entry
    const { data: entry, error: entryError } = await supabase
      .from('list_entries')
      .select('id, list_id, participant_token_hash, device_token_hash')
      .eq('id', entryId)
      .eq('list_id', list.id)
      .single();

    if (entryError || !entry) {
      return { success: false, error: 'Entry not found.' };
    }

    // 3. Authorization check
    let authorized = false;

    // A. Creator authorization via managementToken
    if (managementToken) {
      const hashedManagementToken = hashToken(managementToken);
      if (secureCompare(hashedManagementToken, list.management_token_hash)) {
        authorized = true;
      }
    }

    // B. Participant self-removal authorization (via localStorage token or HttpOnly device cookie)
    if (!authorized) {
      const cookieStore = await cookies();
      const deviceId = cookieStore.get(DEVICE_COOKIE_NAME)?.value;

      const matchesParticipant =
        !!participantToken &&
        secureCompare(hashToken(participantToken), entry.participant_token_hash);
      const matchesDevice =
        !!deviceId &&
        !!entry.device_token_hash &&
        secureCompare(hashToken(deviceId), entry.device_token_hash);

      if (matchesParticipant || matchesDevice) {
        if (!list.allow_self_removal) {
          return {
            success: false,
            error: 'Participant self-removal is not enabled for this list.',
          };
        }
        authorized = true;
      }
    }

    if (!authorized) {
      return {
        success: false,
        error: 'You do not have permission to remove this entry.',
      };
    }

    // 4. Delete entry
    const { error: deleteError } = await supabase
      .from('list_entries')
      .delete()
      .eq('id', entryId)
      .eq('list_id', list.id);

    if (deleteError) {
      console.error('Error deleting entry:', deleteError);
      return { success: false, error: 'Failed to delete entry.' };
    }

    return { success: true };
  } catch (err) {
    console.error('Unexpected error in removeEntry:', err);
    return { success: false, error: 'An unexpected server error occurred.' };
  }
}
