import { createServerAdminClient } from '@/lib/db/supabase-server';
import { hashToken, secureCompare } from '@/lib/utils/crypto';
import {
  DbList,
  DbListEntry,
  ManagementListInfo,
  PublicListEntry,
  PublicListInfo,
} from '@/lib/types';
import { computeStats, computeStatus, isListKind, normalizeConfig, ListStats } from './logic';

export const ENTRY_COLUMNS =
  'id, name, created_at, participant_token_hash, device_token_hash, slot_key, claim_url';

export const DEVICE_COOKIE_NAME = 'jerin_device_id';

export function accessCookieName(publicId: string) {
  return `jerin_access_${publicId}`;
}

export function expectedAccessToken(accessCode: string, publicId: string) {
  return hashToken(`${accessCode}:${publicId}`);
}

export function mapEntry(
  entry: DbListEntry,
  viewerTokenHash: string | null,
  viewerDeviceHash: string | null = null
): PublicListEntry {
  const matchesParticipant =
    viewerTokenHash !== null && secureCompare(viewerTokenHash, entry.participant_token_hash);
  const matchesDevice =
    viewerDeviceHash !== null &&
    !!entry.device_token_hash &&
    secureCompare(viewerDeviceHash, entry.device_token_hash);

  return {
    id: entry.id,
    name: entry.name,
    createdAt: entry.created_at,
    isOwn: matchesParticipant || matchesDevice,
    slotKey: entry.slot_key ?? null,
    claimUrl: entry.claim_url ?? null,
  };
}

export async function fetchListRow(publicId: string): Promise<DbList | null> {
  if (!/^[a-zA-Z0-9_-]{4,32}$/.test(publicId)) return null;
  const supabase = createServerAdminClient();
  const { data, error } = await supabase
    .from('lists')
    .select('*')
    .eq('public_id', publicId)
    .maybeSingle();
  if (error || !data || data.status === 'DELETED') return null;
  return data as DbList;
}

export async function fetchEntries(listId: string): Promise<DbListEntry[]> {
  const supabase = createServerAdminClient();
  const { data, error } = await supabase
    .from('list_entries')
    .select(ENTRY_COLUMNS)
    .eq('list_id', listId)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true });
  if (error) {
    console.error('Error fetching entries:', error);
    throw new Error('Failed to fetch entries');
  }
  return (data ?? []) as DbListEntry[];
}

export function buildListInfo(list: DbList, entries: PublicListEntry[]): {
  info: PublicListInfo;
  stats: ListStats;
} {
  const kind = isListKind(list.kind) ? list.kind : 'signup';
  const config = normalizeConfig(kind, list.config);
  const stats = computeStats(kind, config, entries, list.max_entries);
  const status = computeStatus({
    rawStatus: list.status,
    expiresAt: list.expires_at,
    isFull: stats.isFull,
  });

  return {
    stats,
    info: {
      publicId: list.public_id,
      kind,
      config,
      creatorName: list.creator_name ?? null,
      title: list.title,
      description: list.description,
      requiresAccessCode: !!list.access_code,
      maxEntries: list.max_entries,
      allowDuplicates: list.allow_duplicates,
      allowSelfRemoval: list.allow_self_removal,
      onePerDevice: !!list.one_per_device,
      status,
      expiresAt: list.expires_at,
      createdAt: list.created_at,
      entryCount: entries.length,
    },
  };
}

export function buildManagementInfo(list: DbList, entries: PublicListEntry[]): ManagementListInfo {
  const { info } = buildListInfo(list, entries);
  return {
    ...info,
    accessCode: list.access_code,
    rawStatus: list.status,
    managementTokenValid: true,
  };
}

export function isManager(list: DbList, managementToken: string | null | undefined): boolean {
  if (!managementToken) return false;
  return secureCompare(hashToken(managementToken), list.management_token_hash);
}
