'use client';

import React, { useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { useLocalStorageSync } from '@/lib/hooks/use-local-storage';
import { ComputedListStatus, JoinPayload, ListKind, PublicListEntry } from '@/lib/types';
import { ListStats } from '@/lib/lists/logic';
import { KIND_META } from '@/lib/lists/kinds';
import { UserPlus, Check } from 'lucide-react';

interface JoinFormProps {
  kind: ListKind;
  stats: ListStats;
  status: ComputedListStatus;
  onSubmit: (payload: JoinPayload) => Promise<{ success: boolean; message?: string }>;
  allowSelfRemoval?: boolean;
  onePerDevice?: boolean;
  requireLink?: boolean;
  ownEntry?: PublicListEntry | null;
  selectedSlotKey?: string | null;
  onSelectSlot?: (slotKey: string) => void;
}

export function JoinForm({
  kind,
  stats,
  status,
  onSubmit,
  allowSelfRemoval = true,
  onePerDevice = false,
  requireLink = false,
  ownEntry = null,
  selectedSlotKey,
  onSelectSlot,
}: JoinFormProps) {
  const savedName = useLocalStorageSync<string>('jerin_participant_name', '');
  const [nameInput, setNameInput] = useState<string | null>(null);
  const name = nameInput ?? savedName;
  const setName = (v: string) => setNameInput(v);
  const [claimUrl, setClaimUrl] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const isClosed = status === 'CLOSED';
  const isExpired = status === 'EXPIRED';
  const isFull = status === 'FULL';
  const canJoin = status === 'OPEN';
  const meta = KIND_META[kind];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canJoin || isSubmitting) return;

    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMessage('Please enter your name.');
      return;
    }

    if (kind === 'slots' && !selectedSlotKey) {
      setErrorMessage('Tap an available item above to claim it.');
      return;
    }

    let normalizedUrl: string | undefined;
    if (kind === 'slots' && requireLink) {
      const rawUrl = claimUrl.trim();
      if (!rawUrl) {
        setErrorMessage('Paste the invite or resource link before claiming.');
        return;
      }
      const candidate = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
      try {
        const parsed = new URL(candidate);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          throw new Error('Invalid protocol');
        }
        normalizedUrl = parsed.toString();
      } catch {
        setErrorMessage('Enter a valid link (e.g., https://chat.whatsapp.com/...).');
        return;
      }
    }

    setErrorMessage(null);
    setSuccessNotice(null);
    setIsSubmitting(true);

    try {
      const res = await onSubmit({
        name: trimmed,
        slotKey: kind === 'slots' ? selectedSlotKey : undefined,
        claimUrl: normalizedUrl,
      });

      if (res.success) {
        try {
          window.localStorage.setItem('jerin_participant_name', trimmed);
        } catch {
          // ignore
        }
        if (kind === 'signup') setName('');
        setClaimUrl('');
        const claimedLabel =
          kind === 'slots'
            ? stats.slots.find((s) => s.key === selectedSlotKey)?.label
            : null;
        setSuccessNotice(
          claimedLabel
            ? `Claimed "${claimedLabel}" for ${trimmed}.`
            : `Added "${trimmed}" to the list.`
        );
        setTimeout(() => setSuccessNotice(null), 4000);
      } else {
        setErrorMessage(res.message || 'Could not save your entry.');
      }
    } catch {
      setErrorMessage('Network error. Please check your connection and retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!canJoin) {
    let message = 'This list is not accepting new entries.';
    if (isFull) {
      message =
        kind === 'slots'
          ? 'All items have been claimed.'
          : 'This list has reached its maximum cap.';
    }
    if (isClosed) message = 'Submissions have been closed by the organizer.';
    if (isExpired) message = 'This list has reached its deadline.';

    return (
      <div className="bg-[#F4F0E8] border border-[#E6E1D6] rounded-xl p-4 text-center text-sm text-[#635F5A]">
        {message}
      </div>
    );
  }

  if (onePerDevice && ownEntry) {
    const claimedSlot =
      kind === 'slots' && ownEntry.slotKey
        ? stats.slots.find((s) => s.key === ownEntry.slotKey)?.label
        : null;

    return (
      <div className="bg-[#FBF9F5] border border-[#E6E1D6] rounded-xl p-4 space-y-1">
        <p className="text-sm font-semibold text-[#191716]">
          {claimedSlot ? (
            <>
              You claimed <span className="text-[#C83E23]">{claimedSlot}</span> as{' '}
              <span>{ownEntry.name}</span>.
            </>
          ) : (
            <>
              You’re already on this list as <span className="text-[#C83E23]">{ownEntry.name}</span>.
            </>
          )}
        </p>
        <p className="text-xs text-[#635F5A]">
          {allowSelfRemoval
            ? 'This list allows one entry per device. Remove your entry below if you want to change it.'
            : 'This list allows one entry per device.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {errorMessage && (
        <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-medium rounded-lg p-3 flex items-start gap-2">
          <span className="font-bold shrink-0">•</span>
          <span>{errorMessage}</span>
        </div>
      )}

      {successNotice && (
        <div className="bg-[#F0FDF4] border border-[#BBF7D0] text-[#166534] text-xs font-medium rounded-lg p-3 flex items-start gap-2">
          <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{successNotice}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        {kind === 'slots' && (
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold uppercase tracking-wider text-[#635F5A]">
              1. Pick an available item
            </span>
            <div className="flex flex-wrap gap-1.5">
              {stats.slots.map((s) => {
                const selected = selectedSlotKey === s.key;
                return (
                  <button
                    key={s.key}
                    type="button"
                    disabled={s.isFull}
                    onClick={() => {
                      onSelectSlot?.(s.key);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer flex items-center gap-1.5 ${
                      s.isFull
                        ? 'bg-[#F3F4F6] text-[#969188] border-[#E5E7EB] line-through cursor-not-allowed'
                        : selected
                          ? 'bg-[#C83E23] text-white border-[#C83E23]'
                          : 'bg-[#FBF9F5] text-[#191716] border-[#CEC7B8] hover:border-[#C83E23]'
                    }`}
                  >
                    <span>{s.label}</span>
                    {s.capacity !== null && (
                      <span className="font-mono text-[10px] opacity-80">
                        {s.taken}/{s.capacity}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {kind === 'slots' && requireLink && (
          <Input
            label="2. Paste link (e.g., WhatsApp group invite)"
            type="text"
            inputMode="url"
            placeholder="https://chat.whatsapp.com/..."
            value={claimUrl}
            onChange={(e) => {
              setClaimUrl(e.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            maxLength={300}
            disabled={isSubmitting}
            required
            className="h-12 font-mono text-sm"
          />
        )}

        <div className="flex gap-2 items-stretch">
          <div className="flex-1 min-w-0">
            <Input
              type="text"
              placeholder="Your name..."
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              maxLength={70}
              disabled={isSubmitting}
              autoComplete="name"
              required
              className="h-12 text-[16px]"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            isLoading={isSubmitting}
            loadingText={kind === 'slots' ? 'Claiming...' : 'Adding...'}
            disabled={isSubmitting || !name.trim()}
            className="h-12 px-5 font-semibold text-sm shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>{meta.joinVerb}</span>
          </Button>
        </div>
      </form>

      {allowSelfRemoval && (
        <p className="text-[11px] text-[#969188] px-1">
          You can remove your entry later from this browser if needed.
        </p>
      )}
    </div>
  );
}
