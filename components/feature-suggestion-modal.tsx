'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { X, PenLine, ChevronUp, RefreshCw } from 'lucide-react';
import { Button } from './ui/button';
import { suggestFeature, toggleFeatureVote } from '@/lib/actions/suggest-feature';
import { FeatureCategory } from '@/lib/utils/validation';
import { useLocalStorageSync } from '@/lib/hooks/use-local-storage';
import type { PublicFeatureSuggestion } from '@/app/api/suggestions/route';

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
    placeholder: 'e.g., Put extra people on a waitlist when a list is full',
  },
  {
    value: 'whatsapp',
    label: 'WhatsApp flow',
    placeholder: 'e.g., Let me copy just the names without the link',
  },
  {
    value: 'organizer',
    label: 'Organizer tools',
    placeholder: 'e.g., Let me download the list as Excel or CSV',
  },
  {
    value: 'other',
    label: 'Something else',
    placeholder: 'Write your idea here...',
  },
];

const CATEGORY_LABELS: Record<FeatureCategory, string> = {
  list_rule: 'List rules',
  whatsapp: 'WhatsApp flow',
  organizer: 'Organizer tools',
  other: 'Other',
};

const STATUS_BADGES: Record<'PLANNED' | 'SHIPPED', { label: string; className: string }> = {
  PLANNED: {
    label: 'Planned',
    className: 'bg-[#191716] text-[#FBF9F5]',
  },
  SHIPPED: {
    label: 'Shipped',
    className: 'bg-[#F0FDF4] text-[#166534] border border-[#BBF7D0]',
  },
};

function formatSlipNumber(n: number): string {
  return `#${String(n).padStart(4, '0')}`;
}

export function FeatureSuggestionModal({ onClose }: FeatureSuggestionModalProps) {
  const savedCreatorName = useLocalStorageSync<string>('jerin_creator_name', '');
  const savedParticipantName = useLocalStorageSync<string>('jerin_participant_name', '');
  const defaultName = savedCreatorName || savedParticipantName;

  const [tab, setTab] = useState<'suggest' | 'public'>('suggest');

  // Suggest form state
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

  // Public suggestions state
  const [suggestions, setSuggestions] = useState<PublicFeatureSuggestion[]>([]);
  const [isLoadingPublic, setIsLoadingPublic] = useState(true);
  const [publicError, setPublicError] = useState<string | null>(null);
  const [votingIds, setVotingIds] = useState<Record<number, boolean>>({});

  const authorName = nameInput ?? defaultName;
  const activeCat = CATEGORIES.find((c) => c.value === category) ?? CATEGORIES[0];

  const fetchPublicSuggestions = useCallback(async () => {
    const res = await fetch('/api/suggestions', { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to load');
    const data = await res.json();
    return Array.isArray(data.suggestions)
      ? (data.suggestions as PublicFeatureSuggestion[])
      : [];
  }, []);

  const loadSuggestions = useCallback(async () => {
    setIsLoadingPublic(true);
    setPublicError(null);
    try {
      const items = await fetchPublicSuggestions();
      setSuggestions(items);
    } catch {
      setPublicError('Could not load suggestions right now.');
    } finally {
      setIsLoadingPublic(false);
    }
  }, [fetchPublicSuggestions]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const items = await fetchPublicSuggestions();
        if (!cancelled) {
          setSuggestions(items);
          setPublicError(null);
        }
      } catch {
        if (!cancelled) {
          setPublicError('Could not load suggestions right now.');
        }
      } finally {
        if (!cancelled) {
          setIsLoadingPublic(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchPublicSuggestions]);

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
      const cleanAuthor = authorName.trim() || null;
      const res = await suggestFeature({
        category,
        message: cleanMessage,
        authorName: cleanAuthor,
        contact: contact.trim() || null,
        pagePath,
      });

      if (!res.success) {
        setError(res.error || 'Could not file your suggestion. Please try again.');
        return;
      }

      const newId = res.slipNumber ?? Date.now();
      setSuggestions((prev) => [
        {
          id: newId,
          category,
          message: cleanMessage,
          authorName: cleanAuthor,
          status: 'NEW',
          votes: 1,
          hasVoted: true,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);

      setFiledSlip({
        number: newId,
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

  const handleToggleVote = async (item: PublicFeatureSuggestion) => {
    if (votingIds[item.id]) return;

    const nextVoted = !item.hasVoted;
    const delta = nextVoted ? 1 : -1;

    setVotingIds((prev) => ({ ...prev, [item.id]: true }));
    setSuggestions((prev) =>
      prev.map((s) =>
        s.id === item.id
          ? { ...s, hasVoted: nextVoted, votes: Math.max(0, s.votes + delta) }
          : s
      )
    );

    try {
      const res = await toggleFeatureVote(item.id);
      if (res.success && res.votes !== undefined) {
        setSuggestions((prev) =>
          prev.map((s) =>
            s.id === item.id ? { ...s, hasVoted: !!res.voted, votes: res.votes! } : s
          )
        );
      } else {
        // Revert optimistic vote on failure
        setSuggestions((prev) =>
          prev.map((s) =>
            s.id === item.id
              ? { ...s, hasVoted: item.hasVoted, votes: item.votes }
              : s
          )
        );
      }
    } catch {
      setSuggestions((prev) =>
        prev.map((s) =>
          s.id === item.id ? { ...s, hasVoted: item.hasVoted, votes: item.votes } : s
        )
      );
    } finally {
      setVotingIds((prev) => ({ ...prev, [item.id]: false }));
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
      <div className="bg-white border-t sm:border border-[#E6E1D6] rounded-t-2xl sm:rounded-2xl w-full max-w-md overflow-hidden shadow-[0_8px_24px_rgba(25,23,22,0.12)] my-0 sm:my-auto flex flex-col max-h-[90vh]">
        {/* Top Strip */}
        <div className="px-5 py-3 bg-[#FBF9F5] border-b border-[#E6E1D6] flex items-center justify-between gap-3 shrink-0">
          <div className="inline-flex items-stretch rounded-[5px] border border-[#191716]/20 bg-white overflow-hidden">
            <span className="px-2.5 py-1 bg-[#191716] text-[#FBF9F5] font-mono text-[10px] font-semibold uppercase tracking-wider leading-none flex items-center">
              {tab === 'suggest' && filedSlip ? 'Filed' : 'Suggestions'}
            </span>
            <span className="px-2.5 py-1 bg-[#FBF9F5] font-mono text-[11px] font-semibold text-[#635F5A] tabular-nums leading-none flex items-center border-l border-[#E6E1D6]">
              {tab === 'suggest' && filedSlip ? formatSlipNumber(filedSlip.number) : 'Jerin'}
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

        {/* Two-Tab Switcher */}
        <div
          role="tablist"
          aria-label="Suggestion modal views"
          className="grid grid-cols-2 border-b border-[#E6E1D6] bg-[#F4F0E8]/60 shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'suggest'}
            onClick={() => setTab('suggest')}
            className={`min-h-[44px] px-3 text-xs font-semibold transition-colors cursor-pointer border-b-2 ${
              tab === 'suggest'
                ? 'bg-white text-[#191716] border-[#C83E23]'
                : 'text-[#635F5A] border-transparent hover:text-[#191716]'
            }`}
          >
            Suggest a feature
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'public'}
            onClick={() => setTab('public')}
            className={`min-h-[44px] px-3 text-xs font-semibold transition-colors cursor-pointer border-b-2 flex items-center justify-center gap-1.5 ${
              tab === 'public'
                ? 'bg-white text-[#191716] border-[#C83E23]'
                : 'text-[#635F5A] border-transparent hover:text-[#191716]'
            }`}
          >
            <span>Requested</span>
            {!isLoadingPublic && (
              <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#EDE7DC] text-[#635F5A] tabular-nums leading-none">
                {suggestions.length}
              </span>
            )}
          </button>
        </div>

        {/* TAB 1: SUGGEST FORM / FILED RECEIPT */}
        {tab === 'suggest' && (
          <div className="overflow-y-auto">
            {filedSlip ? (
              <div className="p-5 sm:p-6 space-y-5">
                <div className="space-y-1">
                  <h2
                    id="suggestion-slip-title"
                    className="text-lg font-bold tracking-tight text-[#191716]"
                  >
                    Suggestion saved.
                  </h2>
                  <p className="text-xs text-[#635F5A] leading-relaxed">
                    Your suggestion is now live on the public board where others can upvote it.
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
                    onClick={() => {
                      setFiledSlip(null);
                      setTab('public');
                    }}
                    className="w-full text-xs font-medium"
                  >
                    View all requests
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    onClick={() => setFiledSlip(null)}
                    className="w-full text-xs font-semibold"
                  >
                    Write another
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
                    What should Jerin do next?
                  </h2>
                  <p className="text-xs text-[#635F5A] leading-relaxed">
                    Share an idea for your class or group chat. Suggestions show up on the public tab.
                  </p>
                </div>

                {error && (
                  <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-medium rounded-md p-3">
                    {error}
                  </div>
                )}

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
                    rows={3}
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
                      Email / X <span className="font-normal normal-case text-[#969188]">(private)</span>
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
        )}

        {/* TAB 2: PUBLIC REQUESTED FEATURES */}
        {tab === 'public' && (
          <div className="flex-1 overflow-y-auto">
            <div className="px-5 py-2.5 bg-[#FBF9F5] border-b border-[#E6E1D6] flex items-center justify-between">
              <span className="text-[11px] text-[#635F5A]">
                Tap ▲ to second an idea you want.
              </span>
              <button
                type="button"
                onClick={loadSuggestions}
                disabled={isLoadingPublic}
                className="inline-flex items-center gap-1 text-[11px] font-mono text-[#635F5A] hover:text-[#191716] py-1 px-1.5 rounded hover:bg-[#EDE7DC] cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${isLoadingPublic ? 'animate-spin text-[#C83E23]' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {isLoadingPublic ? (
              <div className="p-5 space-y-3 animate-pulse">
                <div className="h-16 bg-[#F4F0E8] rounded-lg" />
                <div className="h-16 bg-[#F4F0E8] rounded-lg" />
                <div className="h-16 bg-[#F4F0E8] rounded-lg" />
              </div>
            ) : publicError ? (
              <div className="p-6 text-center space-y-3">
                <p className="text-xs text-[#991B1B]">{publicError}</p>
                <Button type="button" size="sm" variant="secondary" onClick={loadSuggestions}>
                  Try again
                </Button>
              </div>
            ) : suggestions.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <p className="text-sm font-medium text-[#191716]">No feature requests yet.</p>
                <p className="text-xs text-[#969188]">
                  Got an idea? Switch over and add the first one.
                </p>
                <Button type="button" size="sm" variant="primary" onClick={() => setTab('suggest')}>
                  Suggest a feature
                </Button>
              </div>
            ) : (
              <ul className="divide-y divide-[#E6E1D6]">
                {suggestions.map((item) => {
                  const statusBadge =
                    item.status === 'PLANNED' || item.status === 'SHIPPED'
                      ? STATUS_BADGES[item.status]
                      : null;

                  return (
                    <li
                      key={item.id}
                      className="px-5 py-3.5 flex items-start justify-between gap-3 hover:bg-[#FBF9F5]/70 transition-colors"
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#969188]">
                            {CATEGORY_LABELS[item.category] ?? 'Other'}
                          </span>
                          {statusBadge && (
                            <span
                              className={`font-mono text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded ${statusBadge.className}`}
                            >
                              {statusBadge.label}
                            </span>
                          )}
                        </div>

                        <p className="text-sm text-[#191716] leading-snug break-words whitespace-pre-line">
                          {item.message}
                        </p>

                        <p className="text-[11px] text-[#969188] font-mono">
                          {item.authorName ? item.authorName : 'Anonymous'} ·{' '}
                          {new Date(item.createdAt).toLocaleDateString([], {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleVote(item)}
                        disabled={!!votingIds[item.id]}
                        aria-label={item.hasVoted ? 'Remove vote' : 'Upvote suggestion'}
                        aria-pressed={item.hasVoted}
                        className={`min-w-[44px] min-h-[48px] px-2 rounded-lg border flex flex-col items-center justify-center gap-0.5 shrink-0 transition-colors cursor-pointer ${
                          item.hasVoted
                            ? 'bg-[#FDF1EE] border-[#C83E23] text-[#C83E23]'
                            : 'bg-white border-[#E6E1D6] text-[#635F5A] hover:border-[#CEC7B8] hover:text-[#191716]'
                        }`}
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                        <span className="font-mono text-xs font-semibold tabular-nums leading-none">
                          {item.votes}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
