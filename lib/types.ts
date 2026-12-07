export type DbListStatus = 'ACTIVE' | 'CLOSED' | 'DELETED';
export type ComputedListStatus = 'OPEN' | 'FULL' | 'CLOSED' | 'EXPIRED';

/** The two list shapes Jerin supports: Open List (signup) and Claim List (slots). */
export type ListKind = 'signup' | 'slots';
export const LIST_KINDS: ListKind[] = ['signup', 'slots'];

export interface SlotDefinition {
  key: string;
  label: string;
  capacity: number | null;
}

/** Mode-specific settings stored in `lists.config` (JSONB). */
export interface ListConfig {
  slots?: SlotDefinition[];
  /** When true on a Claim List, claiming an item requires pasting a valid URL (e.g., WhatsApp invite link). */
  requireLink?: boolean;
}

export interface DbList {
  id: string;
  public_id: string;
  creator_name: string | null;
  title: string;
  description: string | null;
  access_code: string | null;
  management_token_hash: string;
  max_entries: number | null;
  allow_duplicates: boolean;
  allow_self_removal: boolean;
  one_per_device?: boolean;
  status: DbListStatus;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
  kind?: ListKind | null;
  config?: ListConfig | null;
}

export interface DbListEntry {
  id: number;
  list_id: string;
  name: string;
  normalized_name: string;
  participant_token_hash: string;
  device_token_hash?: string | null;
  claim_url?: string | null;
  created_at: string;
  slot_key?: string | null;
}

export interface PublicListInfo {
  publicId: string;
  kind: ListKind;
  config: ListConfig;
  creatorName: string | null;
  title: string;
  description: string | null;
  requiresAccessCode: boolean;
  maxEntries: number | null;
  allowDuplicates: boolean;
  allowSelfRemoval: boolean;
  onePerDevice: boolean;
  status: ComputedListStatus;
  expiresAt: string | null;
  createdAt: string;
  entryCount: number;
}

export interface PublicListEntry {
  id: number;
  name: string;
  createdAt: string;
  isOwn: boolean;
  slotKey?: string | null;
  claimUrl?: string | null;
}

export interface ManagementListInfo extends PublicListInfo {
  accessCode: string | null;
  rawStatus: DbListStatus;
  managementTokenValid: boolean;
}

export interface RecentListStorageItem {
  publicId: string;
  title: string;
  managementToken: string;
  createdAt: string;
  kind?: ListKind;
}

export type AddEntryErrorCode =
  | 'LIST_NOT_FOUND'
  | 'LIST_CLOSED'
  | 'LIST_EXPIRED'
  | 'LIST_FULL'
  | 'SLOT_FULL'
  | 'INVALID_SLOT'
  | 'INVALID_LINK'
  | 'DUPLICATE_NAME'
  | 'DEVICE_ALREADY_JOINED'
  | 'INVALID_ACCESS_CODE'
  | 'RATE_LIMITED'
  | 'INVALID_NAME';

export interface AddEntryResult {
  success: boolean;
  entry?: PublicListEntry;
  error?: AddEntryErrorCode;
  message?: string;
  currentCount?: number;
}

/** What a participant submits when joining a list. */
export interface JoinPayload {
  name: string;
  slotKey?: string | null;
  claimUrl?: string | null;
}
