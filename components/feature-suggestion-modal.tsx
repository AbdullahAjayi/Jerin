'use client';

import React, { useEffect, useState } from 'react';
import { X, PenLine } from 'lucide-react';
import { Button } from './ui/button';
import { suggestFeature } from '@/lib/actions/suggest-feature';
import { FeatureCategory } from '@/lib/utils/validation';
import { useLocalStorageSync } from '@/lib/hooks/use-local-storage';

interface FeatureSuggestionModalProps {
  onClose: () => void;
}

const CATEGORIES: Array<{
  value: FeatureCategory;
  label: string;
  placeholder: string;
}> = [
  {
    value: 'list_rule',
    label: 'List rules',
    placeholder:
      'e.g., Let a capped list spill extra people onto an automatic waitlist instead of blocking them...',
  },
  {
    value: 'whatsapp',
    label: 'WhatsApp flow',
    placeholder:
      'e.g., Add an option to include matric numbers or short notes alongside names when copying to WhatsApp...',
  },
  {
    value: 'organizer',
    label: 'Organizer tools',
    placeholder:
      'e.g., Let course reps download the attendance ledger as a CSV sheet for the lecturer...',
  },
  {
    value: 'other',
    label: 'Something else',
    placeholder:
      'Tell us the group-chat headache you ran into and how Jerin could solve it...',
  },
];

function formatSlipNumber(n: number): string {
  return `#${String(n).padStart(4, '0')}`;
}

export function FeatureSuggestionModal({ onClose }: FeatureSuggestionModalProps) {
  const savedCreatorName = useLocalStorageSync<string>('jerin_creator_name', '');
  const savedParticipantName = useLocalStorageSync<string>('jerin_participant_name', '');
  const defaultName = savedCreatorName || savedParticipantName;

  const [category, setCategory] = useState<FeatureCategory>('list_rule');
  const [message, setMessage] = useState('');
  const [nameInput, setNameInput] = useState<string | null>(null);
  const [contact, setContact] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filedSlip, setFiledSlip] = useState<{
    number: number;
    categoryLabel: string;
    quote: string;
  } | null>(null);

  const authorName = nameInput ?? defaultName;
  const activeCat = CATEGORIES.find((c) => c.value === category) ?? CATEGORIES[0];

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMessage = message.trim();
    if (cleanMessage.length < 8) {
      setError('Please write a short sentence so we understand the idea.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const pagePath = typeof window !== 'undefined' ? window.location.pathname : null;
      const res = await suggestFeature({
        category,
        message: cleanMessage,
        authorName: authorName.trim() || null,
        contact: contact.trim() || null,
        pagePath,
      });

      if (!res.success) {
        setError(res.error || 'Could not file your suggestion. Please try again.');
        return;
      }

      setFiledSlip({
        number: res.slipNumber ?? 1,
        categoryLabel: activeCat.label,
        quote: cleanMessage,
      });
      setMessage('');
    } catch {
      setError('Network error. Please check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="suggestion-slip-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-[#191716]/50 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
    >
      <div className="bg-white border-t sm:border border-[#E6E1D6] rounded-t-2xl sm:rounded-2xl w-full max-w-md overflow-hidden shadow-[0_8px_24px_rgba(25,23,22,0.12)] my-0 sm:my-auto">
        {/* Top Archival Ledger Strip */}
        <div className="px-5 py-3.5 bg-[#FBF9F5] border-b border-[#E6E1D6] flex items-center justify-between gap-3">
          <div className="inline-flex items-stretch rounded-[5px] border border-[#191716]/20 bg-white overflow-hidden">
            <span className="px-2.5 py-1 bg-[#191716] text-[#FBF9F5] font-mono text-[10px] font-semibold uppercase tracking-wider leading-none flex items-center">
              {filedSlip ? 'Filed' : 'Suggestion Slip'}
            </span>
            <span className="px-2.5 py-1 bg-[#FBF9F5] font-mono text-[11px] font-semibold text-[#635F5A] tabular-nums leading-none flex items-center border-l border-[#E6E1D6]">
              {filedSlip ? formatSlipNumber(filedSlip.number) : 'Jerin'}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close suggestion slip"
            className="min-h-[44px] min-w-[44px] -mr-2.5 -my-1.5 flex items-center justify-center text-[#635F5A] hover:text-[#191716] rounded-md hover:bg-[#EDE7DC] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        {filedSlip ? (
          <div className="p-5 sm:p-6 space-y-5">
            <div className="space-y-1">
              <h2
                id="suggestion-slip-title"
                className="text-lg font-bold tracking-tight text-[#191716]"
              >
                Noted on the ledger.
              </h2>
              <p className="text-xs text-[#635F5A] leading-relaxed">
                Thanks for helping shape Jerin — every slip is reviewed directly.
              </p>
            </div>

            <div className="bg-[#FBF9F5] border border-[#E6E1D6] border-l-2 border-l-[#C83E23] rounded-r-lg p-3.5 space-y-1.5">
              <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#969188]">
                {filedSlip.categoryLabel}
              </span>
              <p className="text-sm text-[#191716] leading-relaxed break-words whitespace-pre-line">
                {filedSlip.quote}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <Button
                type="button"
                variant="subtle"
                onClick={() => setFiledSlip(null)}
                className="w-full text-xs font-medium"
              >
                Write another
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={onClose}
                className="w-full text-xs font-semibold"
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
            <div className="space-y-1">
              <h2
                id="suggestion-slip-title"
                className="text-lg font-bold tracking-tight text-[#191716]"
              >
                Suggest a feature
              </h2>
              <p className="text-xs text-[#635F5A] leading-relaxed">
                What would make Jerin work even better for your class or group chat?
              </p>
            </div>

            {error && (
              <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-medium rounded-md p-3">
                {error}
              </div>
            )}

            {/* Category selector */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#635F5A]">
                Area
              </span>
              <div role="radiogroup" aria-label="Feature area" className="grid grid-cols-2 gap-1.5">
                {CATEGORIES.map((cat) => {
                  const active = cat.value === category;
                  return (
                    <button
                      key={cat.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setCategory(cat.value)}
                      className={`min-h-[40px] px-3 py-2 rounded-md border text-xs font-medium text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#FDF1EE] border-[#C83E23] text-[#191716] font-semibold'
                          : 'bg-[#FBF9F5] border-[#E6E1D6] text-[#635F5A] hover:border-[#CEC7B8] hover:text-[#191716]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Idea textarea */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="feature-idea-input"
                  className="text-[11px] font-semibold uppercase tracking-wider text-[#635F5A]"
                >
                  Your Idea
                </label>
                <span className="font-mono text-[11px] text-[#969188] tabular-nums">
                  {message.length} / 500
                </span>
              </div>
              <textarea
                id="feature-idea-input"
                rows={4}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (error) setError(null);
                }}
                placeholder={activeCat.placeholder}
                maxLength={500}
                autoFocus
                required
                className="w-full px-3.5 py-2.5 bg-[#FBF9F5] focus:bg-white border border-[#CEC7B8] rounded-lg text-[16px] leading-relaxed text-[#191716] placeholder:text-[#969188] placeholder:text-sm outline-none focus:border-[#C83E23] focus:ring-1 focus:ring-[#C83E23] transition-colors"
              />
            </div>

            {/* Optional name + contact */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5">
              <div className="space-y-1">
                <label
                  htmlFor="feature-author-input"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-[#635F5A]"
                >
                  Name <span className="font-normal normal-case text-[#969188]">(optional)</span>
                </label>
                <input
                  id="feature-author-input"
                  type="text"
                  value={authorName}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Ada Okafor"
                  maxLength={70}
                  className="w-full min-h-[44px] px-3 bg-white border border-[#CEC7B8] rounded-md text-[16px] sm:text-xs text-[#191716] placeholder:text-[#969188] outline-none focus:border-[#C83E23]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="feature-contact-input"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-[#635F5A]"
                >
                  Email / X <span className="font-normal normal-case text-[#969188]">(optional)</span>
                </label>
                <input
                  id="feature-contact-input"
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="@handle or email"
                  maxLength={120}
                  className="w-full min-h-[44px] px-3 bg-white border border-[#CEC7B8] rounded-md text-[16px] sm:text-xs text-[#191716] placeholder:text-[#969188] outline-none focus:border-[#C83E23]"
                />
              </div>
            </div>

            <div className="pt-1">
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={isSubmitting}
                loadingText="Filing slip..."
                disabled={!message.trim()}
                className="w-full h-11 text-sm font-semibold"
              >
                <PenLine className="w-4 h-4" />
                <span>Send Suggestion</span>
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
