'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { createList } from '@/lib/actions/create-list';
import {
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Plus,
  X,
  ClipboardPaste,
  MessageSquareText,
  Link2,
} from 'lucide-react';
import { notifyStorageUpdate, useLocalStorageSync } from '@/lib/hooks/use-local-storage';
import { LIST_KINDS, ListKind, SlotDefinition } from '@/lib/types';
import { KIND_META, KIND_PREVIEW, KindPreset } from '@/lib/lists/kinds';
import { parsePastedList } from '@/lib/lists/logic';
import { KindIcon } from './kind-icon';

interface EditableSlot {
  key: string;
  label: string;
  capacity: string;
}

const DEFAULT_SLOTS: EditableSlot[] = [
  { key: 's1', label: '', capacity: '1' },
  { key: 's2', label: '', capacity: '1' },
];

export function CreateListForm() {
  const router = useRouter();

  // Active tab: 'signup' (Open List) | 'slots' (Claim List)
  const [kind, setKind] = useState<ListKind>('signup');
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [showSample, setShowSample] = useState(false);

  // Core fields
  const savedCreatorName = useLocalStorageSync<string>('jerin_creator_name', '');
  const [creatorNameInput, setCreatorNameInput] = useState<string | null>(null);
  const creatorName = creatorNameInput ?? savedCreatorName;
  const setCreatorName = (v: string) => setCreatorNameInput(v);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  // Open List: paste from WhatsApp
  const [showPasteImport, setShowPasteImport] = useState(false);
  const [pasteText, setPasteText] = useState('');

  // Claim List: items
  const [slots, setSlots] = useState<EditableSlot[]>(DEFAULT_SLOTS);
  const [slotSeq, setSlotSeq] = useState(3);
  const [requireLink, setRequireLink] = useState(false);

  // Shared options
  const [showOptions, setShowOptions] = useState(false);
  const [maxEntries, setMaxEntries] = useState('');
  const [allowSelfRemoval, setAllowSelfRemoval] = useState(true);
  const [onePerDevice, setOnePerDevice] = useState(true);
  const [requireAccessCode, setRequireAccessCode] = useState(false);
  const [customAccessCode, setCustomAccessCode] = useState('');
  const [expiresAt, setExpiresAt] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const meta = KIND_META[kind];
  const parsedSeedNames = useMemo(
    () => (kind === 'signup' && pasteText.trim() ? parsePastedList(pasteText, 300) : []),
    [kind, pasteText]
  );

  const handleSelectKind = (nextKind: ListKind) => {
    setKind(nextKind);
    setActivePresetId(null);
    setError(null);
  };

  const handleApplyPreset = (preset: KindPreset) => {
    setActivePresetId(preset.id);
    setTitle(preset.title);
    setDescription(preset.description);
    setMaxEntries(preset.maxEntries ? String(preset.maxEntries) : '');

    if (kind === 'slots' && preset.config?.slots) {
      const mapped = preset.config.slots.map((s) => ({
        key: s.key,
        label: s.label,
        capacity: s.capacity ? String(s.capacity) : '',
      }));
      setSlots(mapped);
      setSlotSeq(mapped.length + 1);
      setRequireLink(preset.config.requireLink === true);
    }
    setError(null);
  };

  const handleAddSlot = () => {
    setSlots((prev) => [...prev, { key: `s${slotSeq}`, label: '', capacity: '1' }]);
    setSlotSeq((n) => n + 1);
  };

  const handleAddNumberedBatch = (count = 5) => {
    const remaining = Math.min(count, 40 - slots.length);
    if (remaining <= 0) return;

    // Detect trailing number on the last non-empty row (e.g., "Group 6" -> "Group 7..11")
    const lastLabel = [...slots].reverse().find((s) => s.label.trim())?.label.trim() ?? '';
    const match = lastLabel.match(/^(.*?)(\d+)$/);
    const prefix = match ? match[1] : 'Group ';
    let nextNum = match ? parseInt(match[2], 10) + 1 : slots.length + 1;

    const added: EditableSlot[] = [];
    for (let i = 0; i < remaining; i += 1) {
      added.push({
        key: `s${slotSeq + i}`,
        label: `${prefix}${nextNum}`,
        capacity: '1',
      });
      nextNum += 1;
    }

    setSlots((prev) => [...prev, ...added]);
    setSlotSeq((n) => n + remaining);
  };

  const handleUpdateSlot = (key: string, field: 'label' | 'capacity', value: string) => {
    setSlots((prev) => prev.map((s) => (s.key === key ? { ...s, [field]: value } : s)));
  };

  const handleRemoveSlot = (key: string) => {
    if (slots.length <= 1) return;
    setSlots((prev) => prev.filter((s) => s.key !== key));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCreatorName = creatorName.trim();
    if (!cleanCreatorName) {
      setError('Please enter your name so participants know who created this list.');
      return;
    }

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Please provide a title for your list.');
      return;
    }

    let configPayload: { slots?: SlotDefinition[]; requireLink?: boolean } = {};
    if (kind === 'slots') {
      const cleanSlots: SlotDefinition[] = slots
        .map((s) => ({
          key: s.key,
          label: s.label.trim(),
          capacity: s.capacity.trim() ? Math.max(1, parseInt(s.capacity, 10) || 1) : null,
        }))
        .filter((s) => s.label.length > 0);

      if (cleanSlots.length === 0) {
        setError('Add at least one item for people to claim.');
        return;
      }
      configPayload = { slots: cleanSlots, requireLink };
    }

    setIsLoading(true);
    setError(null);

    const parsedMax = kind === 'signup' && maxEntries ? parseInt(maxEntries, 10) : null;
    const parsedExpiry = expiresAt ? new Date(expiresAt).toISOString() : null;

    try {
      const res = await createList({
        kind,
        config: configPayload,
        creatorName: cleanCreatorName,
        title: cleanTitle,
        description: description.trim() || null,
        maxEntries: parsedMax,
        allowSelfRemoval,
        onePerDevice,
        requireAccessCode,
        customAccessCode: requireAccessCode && customAccessCode ? customAccessCode : null,
        expiresAt: parsedExpiry,
        seedNames: parsedSeedNames.length > 0 ? parsedSeedNames : undefined,
      });

      if (!res.success || !res.publicId || !res.managementToken) {
        setError(res.error || 'Failed to create list. Please retry.');
        setIsLoading(false);
        return;
      }

      try {
        window.localStorage.setItem('jerin_creator_name', cleanCreatorName);
        const stored = localStorage.getItem('jerin_created_lists');
        const list = stored ? JSON.parse(stored) : [];
        const newItem = {
          publicId: res.publicId,
          title: cleanTitle,
          managementToken: res.managementToken,
          createdAt: new Date().toISOString(),
          kind,
        };
        const updated = [
          newItem,
          ...list.filter((x: { publicId: string }) => x.publicId !== res.publicId),
        ].slice(0, 12);
        localStorage.setItem('jerin_created_lists', JSON.stringify(updated));
        notifyStorageUpdate();
      } catch {
        // Ignore localStorage error
      }

      router.push(`/manage/${res.publicId}?t=${res.managementToken}&welcome=1`);
    } catch {
      setError('A connection error occurred. Please check your network.');
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Two-tab list selector */}
      <div role="tablist" aria-label="List type" className="grid grid-cols-2 gap-2">
        {LIST_KINDS.map((k) => {
          const item = KIND_META[k];
          const active = k === kind;
          return (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleSelectKind(k)}
              className={`min-h-[56px] px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-3 ${active
                ? 'bg-white border-[#C83E23] ring-1 ring-[#C83E23] shadow-[0_1px_3px_rgba(25,23,22,0.06)]'
                : 'bg-[#F4F0E8]/70 border-[#E6E1D6] hover:bg-white hover:border-[#CEC7B8]'
                }`}
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${active ? 'bg-[#FDF1EE] text-[#C83E23]' : 'bg-[#EDE7DC] text-[#635F5A]'
                  }`}
              >
                <KindIcon kind={k} className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span
                  className={`block text-sm font-bold leading-tight truncate ${active ? 'text-[#191716]' : 'text-[#635F5A]'
                    }`}
                >
                  {item.label}
                </span>
                <span className="block text-[11px] text-[#969188] truncate mt-0.5">
                  {item.shortDesc}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Mode Explanation + Templates */}
      <div className="bg-[#F4F0E8]/80 border border-[#E6E1D6] rounded-xl p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-[#191716]">{meta.tagline}</p>
            <p className="text-[11px] text-[#635F5A]">Use for: {meta.examples}</p>
          </div>
          <button
            type="button"
            onClick={() => setShowSample((s) => !s)}
            className="shrink-0 inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[#635F5A] hover:text-[#C83E23] px-2 py-1 rounded-md hover:bg-[#EDE7DC] transition-colors cursor-pointer"
          >
            <MessageSquareText className="w-3.5 h-3.5" />
            <span>{showSample ? 'Hide' : 'Sample'}</span>
          </button>
        </div>

        {showSample && (
          <div className="bg-white border border-[#E6E1D6] rounded-xl p-3.5 space-y-2.5 text-xs">
            <div className="flex items-center justify-between border-b border-[#E6E1D6] pb-2">
              <span className="font-bold text-[#191716]">{KIND_PREVIEW[kind].title}</span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#969188]">
                Sample
              </span>
            </div>

            <div className="space-y-1.5">
              {KIND_PREVIEW[kind].items.map((item, idx) => (
                <div key={idx} className="space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#191716]">{item.lead}</span>
                    {item.meta && (
                      <span className="font-mono text-[11px] text-[#635F5A] tabular-nums">
                        {item.meta}
                      </span>
                    )}
                  </div>
                  {item.sub && (
                    <div className="pl-3 border-l-2 border-[#E6E1D6] space-y-0.5 text-[#635F5A]">
                      {item.sub.map((name) => (
                        <div key={name}>{name}</div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <p className="pt-2 border-t border-[#E6E1D6] text-[11px] text-[#635F5A] italic">
              {KIND_PREVIEW[kind].footer}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#969188] mr-1">
            Templates:
          </span>
          {meta.presets.map((preset) => {
            const isSelected = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplyPreset(preset)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${isSelected
                  ? 'bg-[#C83E23] text-white border-[#C83E23]'
                  : 'bg-white text-[#191716] border-[#E6E1D6] hover:border-[#CEC7B8]'
                  }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Composer Card */}
      <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 sm:p-6 shadow-[0_1px_3px_rgba(25,23,22,0.04)]">
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-medium rounded-lg p-3">
              {error}
            </div>
          )}

          <Input
            label="List Title"
            placeholder={meta.titlePlaceholder}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            maxLength={100}
            required
            className="text-base h-12"
          />

          <Input
            label="Your Name"
            placeholder="e.g., Ada Okafor"
            value={creatorName}
            onChange={(e) => {
              setCreatorName(e.target.value);
              if (error) setError(null);
            }}
            maxLength={70}
            autoComplete="name"
            required
            hint="Shown on the list so participants know who created it."
            className="text-base h-12"
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#635F5A]">
              Description (Optional)
            </label>
            <textarea
              rows={2}
              placeholder={meta.descriptionPlaceholder}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={500}
              className="w-full min-h-[64px] px-3.5 py-2.5 bg-white border border-[#CEC7B8] rounded-lg text-sm text-[#191716] placeholder:text-[#969188] transition-colors outline-none focus:border-[#C83E23] focus:ring-1 focus:ring-[#C83E23]"
            />
          </div>

          {/* CLAIM LIST: Items Builder */}
          {kind === 'slots' && (
            <div className="bg-[#FBF9F5] border border-[#E6E1D6] rounded-xl p-3.5 sm:p-4 space-y-3 overflow-hidden">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#635F5A]">
                      Items to Claim
                    </span>
                    {requireLink && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#FDF1EE] text-[#C83E23] font-mono text-[10px] font-semibold">
                        <Link2 className="w-3 h-3" />
                        <span>Link required</span>
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[11px] text-[#635F5A] tabular-nums shrink-0 whitespace-nowrap">
                    {slots.length} / 40
                  </span>
                </div>
                <p className="text-[11px] text-[#969188] leading-relaxed">
                  List each position and how many people can take it (leave Spots blank for no limit).
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-1.5 sm:gap-2 px-0.5 text-[10px] font-mono uppercase tracking-wider text-[#969188]">
                  <span className="w-5 shrink-0" />
                  <span className="flex-1 min-w-0">Item</span>
                  <span className="w-11 sm:w-12 text-center shrink-0">Spots</span>
                  <span className="w-9 shrink-0" />
                </div>

                {slots.map((s, idx) => (
                  <div key={s.key} className="flex items-center gap-1.5 sm:gap-2">
                    <span className="font-mono text-xs text-[#969188] w-5 text-right tabular-nums shrink-0">
                      {idx + 1}.
                    </span>
                    <input
                      type="text"
                      value={s.label}
                      onChange={(e) => handleUpdateSlot(s.key, 'label', e.target.value)}
                      placeholder="e.g., Ushering or Topic 1"
                      maxLength={60}
                      className="flex-1 min-w-0 min-h-[44px] px-3 bg-white border border-[#CEC7B8] rounded-lg text-[16px] sm:text-sm text-[#191716] placeholder:text-[#969188] outline-none focus:border-[#C83E23]"
                    />
                    <input
                      type="number"
                      inputMode="numeric"
                      min="1"
                      max="500"
                      value={s.capacity}
                      onChange={(e) => handleUpdateSlot(s.key, 'capacity', e.target.value)}
                      placeholder="∞"
                      aria-label="Spots available"
                      title="Maximum claims allowed for this item"
                      className="w-11 sm:w-12 shrink-0 min-h-[44px] px-1 bg-white border border-[#CEC7B8] rounded-lg text-[16px] sm:text-sm font-mono text-center text-[#191716] placeholder:text-[#969188] outline-none focus:border-[#C83E23] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveSlot(s.key)}
                      disabled={slots.length <= 1}
                      aria-label="Remove item"
                      className="min-h-[44px] w-9 shrink-0 flex items-center justify-center text-[#969188] hover:text-[#C83E23] disabled:opacity-30 rounded-lg hover:bg-[#EDE7DC] transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {slots.length < 40 && (
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleAddSlot}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C83E23] hover:text-[#B0341B] py-1.5 px-2 rounded-md hover:bg-[#FDF1EE] transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add item</span>
                  </button>

                  {slots.length <= 35 && (
                    <button
                      type="button"
                      onClick={() => handleAddNumberedBatch(5)}
                      className="text-[11px] font-mono font-semibold text-[#635F5A] hover:text-[#191716] py-1 px-2 rounded-md hover:bg-[#EDE7DC] transition-colors cursor-pointer"
                    >
                      + Add 5 numbered
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* OPEN LIST: Paste Existing WhatsApp Chain */}
          {kind === 'signup' && (
            <div>
              <button
                type="button"
                onClick={() => setShowPasteImport((v) => !v)}
                className="flex items-center justify-between gap-2 w-full py-1.5 text-left text-xs font-semibold text-[#635F5A] hover:text-[#191716] transition-colors cursor-pointer select-none"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <ClipboardPaste className="w-3.5 h-3.5 text-[#969188] shrink-0" />
                  <span className="leading-snug">Already started a list in WhatsApp? Paste it here</span>
                </span>
                {parsedSeedNames.length > 0 && (
                  <span className="font-mono text-[11px] text-[#C83E23] shrink-0">
                    {parsedSeedNames.length} found
                  </span>
                )}
              </button>

              {showPasteImport && (
                <div className="mt-2 p-3.5 bg-[#FBF9F5] border border-[#E6E1D6] rounded-xl space-y-2">
                  <textarea
                    rows={4}
                    placeholder={'Paste your chat list as-is:\n1. Ada Okafor\n2. Tunde Bakare\n3.'}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#CEC7B8] rounded-lg text-xs font-mono text-[#191716] placeholder:text-[#969188] outline-none focus:border-[#C83E23]"
                  />
                  {parsedSeedNames.length > 0 && (
                    <p className="text-[11px] text-[#166534] font-medium">
                      Ready to import {parsedSeedNames.length} name
                      {parsedSeedNames.length === 1 ? '' : 's'}: {parsedSeedNames.slice(0, 4).join(', ')}
                      {parsedSeedNames.length > 4 ? ` +${parsedSeedNames.length - 4} more` : ''}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Collapsible Rules & Limits */}
          <div className="pt-1 border-t border-[#E6E1D6]">
            <button
              type="button"
              onClick={() => setShowOptions(!showOptions)}
              className="flex items-center justify-between gap-2 w-full py-2 text-left text-xs font-semibold text-[#635F5A] hover:text-[#191716] transition-colors cursor-pointer select-none"
            >
              <div className="flex items-center gap-2 min-w-0">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#969188] shrink-0" />
                <span>Rules, Cap &amp; Access Code</span>
              </div>
              {showOptions ? (
                <ChevronUp className="w-4 h-4 text-[#969188]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#969188]" />
              )}
            </button>

            {showOptions && (
              <div className="mt-2 p-4 bg-[#FBF9F5] border border-[#E6E1D6] rounded-xl space-y-4 text-xs">
                {kind === 'signup' && (
                  <Input
                    label="Maximum names (optional)"
                    type="number"
                    min="1"
                    max="1000"
                    placeholder="Unlimited (default)"
                    value={maxEntries}
                    onChange={(e) => setMaxEntries(e.target.value)}
                    hint="List locks automatically once this cap is reached."
                  />
                )}

                {kind === 'slots' && (
                  <div className="flex items-center justify-between py-1">
                    <div>
                      <span className="font-semibold text-[#191716] block">
                        Require a link when claiming a spot
                      </span>
                      <span className="text-[#969188] text-[11px]">
                        Each claim asks for an invite or resource URL (e.g., WhatsApp group link)
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={requireLink}
                      onChange={(e) => setRequireLink(e.target.checked)}
                      className="w-5 h-5 accent-[#C83E23] cursor-pointer shrink-0 ml-3"
                    />
                  </div>
                )}

                <div className={`flex items-center justify-between py-1 ${kind === 'slots' ? 'border-t border-[#E6E1D6]/60 pt-2' : ''}`}>
                  <div>
                    <span className="font-semibold text-[#191716] block">
                      Allow participants to remove their own entry
                    </span>
                    <span className="text-[#969188] text-[11px]">
                      Default: on (recognized via the same browser)
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={allowSelfRemoval}
                    onChange={(e) => setAllowSelfRemoval(e.target.checked)}
                    className="w-5 h-5 accent-[#C83E23] cursor-pointer shrink-0 ml-3"
                  />
                </div>

                <div className="flex items-center justify-between py-1 border-t border-[#E6E1D6]/60 pt-2">
                  <div>
                    <span className="font-semibold text-[#191716] block">
                      Limit to one entry per device
                    </span>
                    <span className="text-[#969188] text-[11px]">
                      Default: on (prevents adding extra names or claiming multiple spots from the same browser)
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={onePerDevice}
                    onChange={(e) => setOnePerDevice(e.target.checked)}
                    className="w-5 h-5 accent-[#C83E23] cursor-pointer shrink-0 ml-3"
                  />
                </div>

                <div className="border-t border-[#E6E1D6]/60 pt-2 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-[#191716] block">
                        Require participant access code
                      </span>
                      <span className="text-[#969188] text-[11px]">
                        Default: off (open to anyone with the link)
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={requireAccessCode}
                      onChange={(e) => setRequireAccessCode(e.target.checked)}
                      className="w-5 h-5 accent-[#C83E23] cursor-pointer"
                    />
                  </div>

                  {requireAccessCode && (
                    <Input
                      label="Custom Code (optional)"
                      placeholder="Leave empty for auto-generated 5-digit code"
                      value={customAccessCode}
                      onChange={(e) => setCustomAccessCode(e.target.value.toUpperCase())}
                      maxLength={10}
                      className="font-mono uppercase text-sm tracking-widest"
                    />
                  )}
                </div>

                <div className="border-t border-[#E6E1D6]/60 pt-2 space-y-1">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#635F5A]">
                    Expiration deadline (optional)
                  </label>
                  <input
                    type="datetime-local"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-1.5 bg-white border border-[#CEC7B8] rounded-lg text-xs text-[#191716] outline-none focus:border-[#C83E23]"
                  />
                  <span className="text-[#969188] text-[11px] block">
                    List automatically stops accepting entries past this time.
                  </span>
                </div>
              </div>
            )}
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={isLoading}
            loadingText="Creating..."
            className="w-full h-12 text-base font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Create {meta.label}</span>
          </Button>
        </form>
      </div>
    </div>
  );
}
