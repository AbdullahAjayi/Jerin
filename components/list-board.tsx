'use client';

import { useState } from 'react';
import { ListKind, PublicListEntry } from '@/lib/types';
import { ListStats } from '@/lib/lists/logic';
import { EntryRow } from './entry-row';
import { ClipboardList, ExternalLink, RefreshCw, Search } from 'lucide-react';

interface ListBoardProps {
  kind: ListKind;
  entries: PublicListEntry[];
  stats: ListStats;
  allowSelfRemoval: boolean;
  requireLink?: boolean;
  isManager?: boolean;
  isOpen?: boolean;
  isRefreshing?: boolean;
  onRefresh?: () => void;
  onRemoveEntry?: (entryId: number) => Promise<void>;
  onSelectSlot?: (slotKey: string) => void;
  selectedSlotKey?: string | null;
}

function isWhatsAppLink(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === 'chat.whatsapp.com' || host === 'wa.me' || host.endsWith('.whatsapp.com');
  } catch {
    return false;
  }
}

export function ListBoard({
  kind,
  entries,
  stats,
  allowSelfRemoval,
  requireLink = false,
  isManager = false,
  isOpen = true,
  isRefreshing = false,
  onRefresh,
  onRemoveEntry,
  onSelectSlot,
  selectedSlotKey,
}: ListBoardProps) {
  const [search, setSearch] = useState('');

  const canRemove = (entry: PublicListEntry) =>
    Boolean(onRemoveEntry && (isManager || (allowSelfRemoval && entry.isOwn)));

  const refreshButton = onRefresh ? (
    <button
      type="button"
      onClick={onRefresh}
      disabled={isRefreshing}
      className="flex items-center gap-1 text-[11px] font-mono text-[#969188] hover:text-[#191716] transition-colors py-1 px-2 rounded-md hover:bg-[#EDE7DC] cursor-pointer"
      title="Refresh list"
    >
      <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin text-[#C83E23]' : ''}`} />
      <span>{isRefreshing ? 'Syncing...' : 'Sync'}</span>
    </button>
  ) : null;

  /* ------------------------------------------------------------------------ */
  /* CLAIM LIST (SLOTS / POSITIONS)                                           */
  /* ------------------------------------------------------------------------ */
  if (kind === 'slots') {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#635F5A]">
            Items &amp; Claims
          </span>
          {refreshButton}
        </div>

        {stats.slots.map((slot) => {
          const isSelected = selectedSlotKey === slot.key;
          const pct = slot.capacity ? Math.min((slot.taken / slot.capacity) * 100, 100) : null;
          return (
            <div
              key={slot.key}
              className={`bg-white border rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(25,23,22,0.04)] ${
                isSelected ? 'border-[#C83E23] ring-1 ring-[#C83E23]' : 'border-[#E6E1D6]'
              }`}
            >
              <div className="px-4 py-3 bg-[#FBF9F5] border-b border-[#E6E1D6] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-semibold text-sm text-[#191716] break-words">
                    {slot.label}
                  </span>
                  <span className="ml-2 font-mono text-xs text-[#635F5A] tabular-nums">
                    {slot.capacity !== null ? `${slot.taken}/${slot.capacity}` : `${slot.taken}`}
                  </span>
                </div>

                {slot.isFull ? (
                  <span className="text-[11px] font-mono font-semibold text-[#166534] bg-[#F0FDF4] border border-[#BBF7D0] px-2 py-0.5 rounded-md shrink-0">
                    {requireLink ? 'Claimed' : 'Filled'}
                  </span>
                ) : (
                  !isManager &&
                  isOpen &&
                  onSelectSlot && (
                    <button
                      type="button"
                      onClick={() => onSelectSlot(slot.key)}
                      className={`text-xs font-semibold px-3 py-1 rounded-lg transition-colors cursor-pointer min-h-[34px] shrink-0 ${
                        isSelected
                          ? 'bg-[#C83E23] text-white'
                          : 'bg-[#FDF1EE] text-[#C83E23] hover:bg-[#F7C7BD]/60'
                      }`}
                    >
                      {isSelected ? 'Selected' : 'Claim'}
                    </button>
                  )
                )}
              </div>

              {pct !== null && (
                <div className="h-1 bg-[#EDE7DC]">
                  <div
                    className={`h-full transition-all ${
                      slot.isFull ? 'bg-[#16A34A]' : 'bg-[#C83E23]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              )}

              {slot.entries.length === 0 ? (
                <p className="px-4 py-3 text-xs text-[#969188]">
                  {slot.capacity !== null
                    ? `${slot.capacity} ${slot.capacity === 1 ? 'spot' : 'spots'} open`
                    : 'Open — no claims yet'}
                </p>
              ) : (
                <ol className="divide-y divide-[#E6E1D6]">
                  {slot.entries.map((entry, idx) => {
                    const isWa = entry.claimUrl ? isWhatsAppLink(entry.claimUrl) : false;
                    return (
                      <EntryRow
                        key={entry.id}
                        index={idx + 1}
                        name={entry.name}
                        isOwn={!isManager && entry.isOwn}
                        rightSlot={
                          entry.claimUrl ? (
                            <a
                              href={entry.claimUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`min-h-[36px] px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                                isWa
                                  ? 'bg-[#25D366] hover:bg-[#20BA5A] text-white'
                                  : 'bg-[#F4F0E8] hover:bg-[#EDE7DC] text-[#191716] border border-[#CEC7B8]'
                              }`}
                            >
                              <span>{isWa ? 'Join Group' : 'Open Link'}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          ) : undefined
                        }
                        allowRemoval={canRemove(entry)}
                        onRemove={canRemove(entry) ? () => onRemoveEntry!(entry.id) : undefined}
                      />
                    );
                  })}
                </ol>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  /* ------------------------------------------------------------------------ */
  /* OPEN LIST (NUMBERED LEDGER)                                              */
  /* ------------------------------------------------------------------------ */
  const q = search.trim().toLowerCase();
  const filteredEntries = q
    ? entries
        .map((e, i) => ({ entry: e, originalIndex: i + 1 }))
        .filter((x) => x.entry.name.toLowerCase().includes(q))
    : entries.map((e, i) => ({ entry: e, originalIndex: i + 1 }));

  return (
    <div className="bg-white border border-[#E6E1D6] rounded-2xl shadow-[0_1px_3px_rgba(25,23,22,0.04)] overflow-hidden">
      <div className="px-4 py-3 bg-[#FBF9F5] border-b border-[#E6E1D6] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <ClipboardList className="w-3.5 h-3.5 text-[#635F5A]" />
          <span className="text-xs font-semibold uppercase tracking-wider text-[#635F5A]">
            Participant Ledger ({entries.length})
          </span>
        </div>
        {refreshButton}
      </div>

      {entries.length >= 12 && (
        <div className="px-3 py-2 border-b border-[#E6E1D6] bg-[#FBF9F5]/50 relative">
          <Search className="w-3.5 h-3.5 text-[#969188] absolute left-6 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find a name..."
            className="w-full min-h-[38px] pl-8 pr-3 bg-white border border-[#E6E1D6] rounded-lg text-xs text-[#191716] placeholder:text-[#969188] outline-none focus:border-[#C83E23]"
          />
        </div>
      )}

      {entries.length === 0 ? (
        <div className="p-8 text-center space-y-2">
          <div className="w-10 h-10 rounded-full bg-[#F4F0E8] flex items-center justify-center mx-auto text-[#969188]">
            <ClipboardList className="w-5 h-5" />
          </div>
          <p className="font-medium text-sm text-[#191716]">No names added yet.</p>
          <p className="text-xs text-[#969188]">
            Be the first to add your name above, or share this link into your group chat.
          </p>
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="p-6 text-center text-xs text-[#969188]">
          No one matching &ldquo;{search}&rdquo;.
        </div>
      ) : (
        <ol className="divide-y divide-[#E6E1D6]">
          {filteredEntries.map(({ entry, originalIndex }) => (
            <EntryRow
              key={entry.id}
              index={originalIndex}
              name={entry.name}
              isOwn={!isManager && entry.isOwn}
              allowRemoval={canRemove(entry)}
              onRemove={canRemove(entry) ? () => onRemoveEntry!(entry.id) : undefined}
            />
          ))}
        </ol>
      )}
    </div>
  );
}
