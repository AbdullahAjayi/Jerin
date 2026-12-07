'use client';

import React, { useState } from 'react';
import { Trash2, Check } from 'lucide-react';

interface EntryRowProps {
  index?: number;
  name: string;
  isOwn: boolean;
  onRemove?: () => Promise<void>;
  allowRemoval?: boolean;
  badge?: React.ReactNode;
  subtext?: string | null;
  rightSlot?: React.ReactNode;
}

export function EntryRow({
  index,
  name,
  isOwn,
  onRemove,
  allowRemoval = true,
  badge,
  subtext,
  rightSlot,
}: EntryRowProps) {
  const [confirming, setConfirming] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);

  const handleRemoveClick = async () => {
    if (!onRemove || isRemoving) return;
    if (!confirming) {
      setConfirming(true);
      setTimeout(() => setConfirming(false), 3500);
      return;
    }

    try {
      setIsRemoving(true);
      await onRemove();
    } finally {
      setIsRemoving(false);
      setConfirming(false);
    }
  };

  return (
    <li
      className={`group flex items-center justify-between gap-2 border-b border-[#E6E1D6] last:border-b-0 transition-colors ${
        isOwn ? 'bg-[#FDF8F6] border-l-2 border-l-[#C83E23]' : 'hover:bg-[#F9F7F3]'
      }`}
    >
      <div className="flex items-baseline flex-1 min-w-0 py-3 pl-3 pr-1">
        {index !== undefined && (
          <span className="w-8 sm:w-9 text-right pr-3 font-mono text-xs font-semibold text-[#969188] select-none tabular-nums shrink-0">
            {index}.
          </span>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-[16px] text-[#191716] break-words leading-snug">
              {name}
            </span>
            {isOwn && (
              <span className="inline-block text-[10px] uppercase font-mono font-bold tracking-wider px-1.5 py-0.5 bg-[#F7C7BD] text-[#902A16] rounded shrink-0">
                You
              </span>
            )}
            {badge}
          </div>
          {subtext && (
            <p className="text-xs text-[#635F5A] mt-0.5 break-words">{subtext}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 pr-2 shrink-0">
        {rightSlot}

        {allowRemoval && onRemove && (
          <button
            type="button"
            onClick={handleRemoveClick}
            disabled={isRemoving}
            title={confirming ? 'Tap again to remove' : 'Remove from list'}
            aria-label={confirming ? `Confirm remove ${name}` : `Remove ${name}`}
            className={`min-h-[44px] px-2.5 flex items-center justify-center gap-1 rounded-md transition-colors cursor-pointer text-xs font-semibold ${
              confirming
                ? 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]'
                : 'min-w-[44px] text-[#969188] hover:text-[#C83E23] active:bg-[#F4F0E8]'
            }`}
          >
            {confirming ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>{isRemoving ? '...' : 'Remove'}</span>
              </>
            ) : (
              <Trash2 className="w-4 h-4" />
            )}
          </button>
        )}
      </div>
    </li>
  );
}
