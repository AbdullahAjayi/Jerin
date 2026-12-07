/**
 * Pure, framework-free list logic shared by the server, the client, the OG image
 * and the test-suite. Only `import type` is allowed here so Node can run it directly.
 */
import type {
  ComputedListStatus,
  DbListStatus,
  ListConfig,
  ListKind,
  PublicListEntry,
  SlotDefinition,
} from '../types';

export function isListKind(value: unknown): value is ListKind {
  return value === 'signup' || value === 'slots';
}

/** Coerce whatever is stored in JSONB into a safe, fully-typed config. */
export function normalizeConfig(kind: ListKind, raw: unknown): ListConfig {
  if (kind !== 'slots') return {};
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const slots = Array.isArray(src.slots) ? src.slots : [];
  return {
    requireLink: src.requireLink === true,
    slots: slots
      .map((s, i): SlotDefinition | null => {
        if (!s || typeof s !== 'object') return null;
        const rec = s as Record<string, unknown>;
        const label = typeof rec.label === 'string' ? rec.label.trim() : '';
        if (!label) return null;
        const cap = Number(rec.capacity);
        return {
          key: typeof rec.key === 'string' && rec.key ? rec.key : `s${i + 1}`,
          label,
          capacity: Number.isFinite(cap) && cap > 0 ? Math.floor(cap) : null,
        };
      })
      .filter((s): s is SlotDefinition => s !== null),
  };
}

/* -------------------------------------------------------------------------- */
/* Stats & status                                                             */
/* -------------------------------------------------------------------------- */

export interface SlotStat extends SlotDefinition {
  taken: number;
  entries: PublicListEntry[];
  isFull: boolean;
  remaining: number | null;
}

export interface ListStats {
  count: number;
  slots: SlotStat[];
  isFull: boolean;
}

export function computeStats(
  kind: ListKind,
  config: ListConfig,
  entries: PublicListEntry[],
  maxEntries: number | null
): ListStats {
  const slots: SlotStat[] = (config.slots ?? []).map((slot) => {
    const slotEntries = entries.filter((e) => e.slotKey === slot.key);
    const taken = slotEntries.length;
    return {
      ...slot,
      taken,
      entries: slotEntries,
      isFull: slot.capacity !== null && taken >= slot.capacity,
      remaining: slot.capacity !== null ? Math.max(slot.capacity - taken, 0) : null,
    };
  });

  const isFull =
    kind === 'slots'
      ? slots.length > 0 && slots.every((s) => s.isFull)
      : maxEntries !== null && entries.length >= maxEntries;

  return {
    count: entries.length,
    slots,
    isFull,
  };
}

export function computeStatus(params: {
  rawStatus: DbListStatus;
  expiresAt: string | null;
  isFull: boolean;
  now?: Date;
}): ComputedListStatus {
  const now = params.now ?? new Date();
  if (params.rawStatus === 'CLOSED') return 'CLOSED';
  if (params.expiresAt && new Date(params.expiresAt) <= now) return 'EXPIRED';
  if (params.isFull) return 'FULL';
  return 'OPEN';
}

/** Short capacity label used in status pills, page titles and OG cards. */
export function capacityLabel(
  kind: ListKind,
  _config: ListConfig,
  stats: ListStats,
  maxEntries: number | null
): string {
  if (kind === 'slots') {
    const capped = stats.slots.filter((s) => s.capacity !== null);
    if (capped.length === stats.slots.length && capped.length > 0) {
      const total = capped.reduce((sum, s) => sum + (s.capacity ?? 0), 0);
      return `${stats.count} / ${total} claimed`;
    }
    return `${stats.count} claimed`;
  }
  return maxEntries ? `${stats.count} / ${maxEntries} names` : `${stats.count} names`;
}

/* -------------------------------------------------------------------------- */
/* Paste-from-WhatsApp import                                                 */
/* -------------------------------------------------------------------------- */

const NUMBERED_LINE = /^\s*(\d{1,3})\s*[.)\]:-]\s*(.*)$/;
const BULLET_LINE = /^\s*[-•*–·]\s+(.*)$/;
const EMOJI = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu;

function cleanName(raw: string): string {
  return raw
    .replace(EMOJI, '')
    .replace(/[*_~`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 70);
}

/**
 * Turns the classic WhatsApp chain ("1. Ada\n2. Tunde\n3.\n4.") — or any
 * pasted block of names — into a clean, de-duplicated array of names.
 */
export function parsePastedList(text: string, limit = 300): string[] {
  const lines = text.split(/\r?\n/);
  const numbered: string[] = [];
  const bullets: string[] = [];
  const plain: string[] = [];

  for (const line of lines) {
    const n = line.match(NUMBERED_LINE);
    if (n) {
      numbered.push(n[2]);
      continue;
    }
    const b = line.match(BULLET_LINE);
    if (b) {
      bullets.push(b[1]);
      continue;
    }
    plain.push(line);
  }

  let source: string[];
  if (numbered.length >= 2) source = numbered;
  else if (bullets.length >= 2) source = bullets;
  else source = [...numbered, ...bullets, ...plain];

  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of source) {
    const name = cleanName(raw);
    if (!name || name.endsWith(':')) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(name);
    if (result.length >= limit) break;
  }
  return result;
}

/* -------------------------------------------------------------------------- */
/* WhatsApp export                                                            */
/* -------------------------------------------------------------------------- */

export interface FormatWhatsAppOptions {
  title: string;
  description?: string | null;
  entries: Array<Partial<PublicListEntry> & { name: string }>;
  publicUrl: string;
  kind?: ListKind;
  config?: ListConfig;
  maxEntries?: number | null;
}

function asEntries(entries: FormatWhatsAppOptions['entries']): PublicListEntry[] {
  return entries.map((e, i) => ({
    id: e.id ?? i,
    name: e.name,
    createdAt: e.createdAt ?? '',
    isOwn: e.isOwn ?? false,
    slotKey: e.slotKey ?? null,
    claimUrl: e.claimUrl ?? null,
  }));
}

/**
 * Formats a list for pasting straight back into a WhatsApp chat.
 */
export function formatListForWhatsApp({
  title,
  description,
  entries: rawEntries,
  publicUrl,
  kind = 'signup',
  config = {},
  maxEntries = null,
}: FormatWhatsAppOptions): string {
  const entries = asEntries(rawEntries);
  const stats = computeStats(kind, config, entries, maxEntries);
  const lines: string[] = [];

  lines.push(`*${title.trim()}*`);
  if (description && description.trim().length > 0) {
    lines.push(description.trim());
  }
  lines.push('');

  if (kind === 'slots') {
    const openPositions: string[] = [];
    for (const slot of stats.slots) {
      const cap = slot.capacity !== null ? ` (${slot.taken}/${slot.capacity})` : ` (${slot.taken})`;
      lines.push(`*${slot.label}*${cap}${slot.isFull ? ' - filled' : ''}`);
      if (slot.entries.length === 0) {
        lines.push('   - _open_');
      } else {
        slot.entries.forEach((e) => {
          const linkSuffix = e.claimUrl ? ` -> ${e.claimUrl}` : '';
          lines.push(`   - ${e.name.trim()}${linkSuffix}`);
        });
      }
      if (!slot.isFull) {
        openPositions.push(
          slot.remaining !== null ? `${slot.label} (${slot.remaining} left)` : slot.label
        );
      }
    }
    if (stats.slots.length === 0) lines.push('(No positions yet)');
    if (openPositions.length > 0 && stats.slots.length > 0) {
      lines.push('');
      lines.push(`Still open: ${openPositions.join(', ')}`);
    }
    lines.push('');
    lines.push(`Claim a spot: ${publicUrl}`);
    return lines.join('\n');
  }

  // Open List (signup)
  if (entries.length === 0) {
    lines.push('(No names added yet)');
  } else {
    entries.forEach((entry, index) => {
      lines.push(`${index + 1}. ${entry.name.trim()}`);
    });
  }
  if (maxEntries && entries.length < maxEntries) {
    const left = maxEntries - entries.length;
    lines.push('');
    lines.push(`_${left} spot${left === 1 ? '' : 's'} left_`);
  }
  lines.push('');
  lines.push(`Join or view live list: ${publicUrl}`);

  return lines.join('\n');
}

/** Generates the WhatsApp web/app share intent URL. */
export function getWhatsAppShareUrl(formattedText: string): string {
  return `https://wa.me/?text=${encodeURIComponent(formattedText)}`;
}
