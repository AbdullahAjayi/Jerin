import React from 'react';
import { ComputedListStatus } from '@/lib/types';

interface BadgeProps {
  status: ComputedListStatus;
  entryCount?: number;
  maxEntries?: number | null;
  labelOverride?: string;
}

export function StatusBadge({ status, entryCount, maxEntries, labelOverride }: BadgeProps) {
  const configs = {
    OPEN: {
      label: 'Open',
      stampClass: 'bg-[#191716] text-[#FBF9F5]',
      borderClass: 'border-[#191716]/20',
    },
    FULL: {
      label: 'Full',
      stampClass: 'bg-[#9A3412] text-[#FFF7ED]',
      borderClass: 'border-[#9A3412]/30',
    },
    CLOSED: {
      label: 'Closed',
      stampClass: 'bg-[#EDE7DC] text-[#635F5A]',
      borderClass: 'border-[#CEC7B8]',
    },
    EXPIRED: {
      label: 'Expired',
      stampClass: 'bg-[#EDE7DC] text-[#635F5A]',
      borderClass: 'border-[#CEC7B8]',
    },
  }[status];

  const countText =
    labelOverride ??
    (entryCount !== undefined
      ? maxEntries
        ? `${entryCount} / ${maxEntries}`
        : `${entryCount} names`
      : null);

  return (
    <div
      className={`inline-flex items-stretch rounded-[5px] border ${configs.borderClass} bg-white overflow-hidden`}
    >
      <span
        className={`px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider leading-none flex items-center ${configs.stampClass}`}
      >
        {configs.label}
      </span>

      {countText && (
        <span className="px-2.5 py-1 bg-[#FBF9F5] font-mono text-xs font-semibold text-[#191716] tabular-nums leading-none flex items-center border-l border-[#E6E1D6]">
          {countText}
        </span>
      )}
    </div>
  );
}
