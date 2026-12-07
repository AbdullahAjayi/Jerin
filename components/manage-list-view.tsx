'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ManagementListInfo, PublicListEntry } from '@/lib/types';
import { ListHeader } from './list-header';
import { ListBoard } from './list-board';
import { CreatorControls } from './creator-controls';
import { ShareActions } from './share-actions';
import { Button } from './ui/button';
import { removeEntry } from '@/lib/actions/remove-entry';
import { bulkAddEntries } from '@/lib/actions/manage-list';
import { capacityLabel, computeStats, parsePastedList } from '@/lib/lists/logic';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardPaste,
  ShieldAlert,
} from 'lucide-react';
import Link from 'next/link';

interface ManageListViewProps {
  list: ManagementListInfo;
  initialEntries: PublicListEntry[];
  managementToken: string;
  isNew?: boolean;
}

export function ManageListView({
  list: initialList,
  initialEntries,
  managementToken,
  isNew = false,
}: ManageListViewProps) {
  const [list, setList] = useState<ManagementListInfo>(initialList);
  const [entries, setEntries] = useState<PublicListEntry[]>(initialEntries);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const isFetchingRef = useRef(false);

  const stats = useMemo(
    () => computeStats(list.kind, list.config, entries, list.maxEntries),
    [list.kind, list.config, entries, list.maxEntries]
  );

  const capLabel = useMemo(
    () => capacityLabel(list.kind, list.config, stats, list.maxEntries),
    [list.kind, list.config, stats, list.maxEntries]
  );

  const parsedPreview = useMemo(
    () => (importText.trim() ? parsePastedList(importText, 300) : []),
    [importText]
  );

  const fetchLatest = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      const res = await fetch(`/api/lists/${list.publicId}`, {
        headers: { 'x-management-token': managementToken },
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        setList((prev) => ({
          ...prev,
          ...data.list,
        }));
        setEntries(data.entries);
      }
    } catch {
      // ignore transient poll errors
    } finally {
      isFetchingRef.current = false;
      setIsRefreshing(false);
    }
  }, [list.publicId, managementToken]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchLatest();
      }
    }, 12000);
    return () => clearInterval(interval);
  }, [fetchLatest]);

  const handleAdminRemoveEntry = async (entryId: number) => {
    setBannerError(null);
    const res = await removeEntry({
      publicId: list.publicId,
      entryId,
      managementToken,
    });

    if (res.success) {
      setEntries((prev) => prev.filter((e) => e.id !== entryId));
      setTimeout(() => fetchLatest(), 150);
    } else {
      setBannerError(res.error || 'Failed to remove entry.');
    }
  };

  const handleBulkImport = async () => {
    if (!importText.trim() || isImporting) return;
    setIsImporting(true);
    setImportFeedback(null);
    setBannerError(null);

    try {
      const res = await bulkAddEntries(list.publicId, managementToken, importText);
      if (res.success) {
        setImportText('');
        setImportFeedback(
          `Added ${res.added ?? 0} name${res.added === 1 ? '' : 's'}${
            res.skipped ? ` (${res.skipped} skipped as duplicates or full)` : ''
          }.`
        );
        fetchLatest();
      } else {
        setBannerError(res.error || 'Could not import names.');
      }
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top navigation pill */}
      <div className="flex items-center justify-between">
        <Link
          href={`/l/${list.publicId}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#635F5A] hover:text-[#C83E23] transition-colors py-1.5 px-2.5 rounded-md hover:bg-[#F4F0E8] min-h-[44px]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>View Public List</span>
        </Link>

        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold bg-[#EDE7DC] text-[#191716] border border-[#CEC7B8]">
          <ShieldAlert className="w-3 h-3 text-[#C83E23]" />
          <span>Organizer View</span>
        </span>
      </div>

      {/* Just-created welcome share card */}
      {isNew && (
        <div className="bg-white border border-[#BBF7D0] rounded-2xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(25,23,22,0.04)] space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-full bg-[#F0FDF4] border border-[#BBF7D0] text-[#166534] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-[#191716]">Your list is ready</p>
              <p className="text-xs text-[#635F5A] leading-relaxed">
                Drop the link into your WhatsApp group so everyone can add themselves. Bookmark this page to manage it later.
              </p>
            </div>
          </div>
          <ShareActions
            title={list.title}
            description={list.description}
            entries={entries}
            publicId={list.publicId}
            kind={list.kind}
            config={list.config}
            maxEntries={list.maxEntries}
          />
        </div>
      )}

      {/* List Header */}
      <ListHeader
        kind={list.kind}
        title={list.title}
        creatorName={list.creatorName}
        description={list.description}
        status={list.status}
        entryCount={entries.length}
        maxEntries={list.maxEntries}
        expiresAt={list.expiresAt}
        capacityText={capLabel}
      />

      {bannerError && (
        <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-medium rounded-lg p-3">
          {bannerError}
        </div>
      )}

      {/* Creator Controls */}
      <CreatorControls
        publicId={list.publicId}
        managementToken={managementToken}
        kind={list.kind}
        config={list.config}
        initialTitle={list.title}
        initialDescription={list.description}
        initialStatus={list.rawStatus}
        initialMaxEntries={list.maxEntries}
        initialOnePerDevice={list.onePerDevice}
        accessCode={list.accessCode}
        onUpdated={fetchLatest}
      />

      {/* Paste-from-WhatsApp bulk importer for sign-up lists */}
      {list.kind === 'signup' && (
        <div className="bg-white border border-[#E6E1D6] rounded-2xl p-4 shadow-xs space-y-3">
          <button
            type="button"
            onClick={() => setShowImport((v) => !v)}
            className="flex items-center justify-between w-full text-xs font-semibold text-[#191716] cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <ClipboardPaste className="w-4 h-4 text-[#C83E23]" />
              <span>Paste names from WhatsApp</span>
            </span>
            <span className="text-[11px] font-mono text-[#635F5A]">
              {showImport ? 'Hide' : 'Import'}
            </span>
          </button>

          {importFeedback && (
            <p className="text-xs font-medium text-[#166534] bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg p-2.5">
              {importFeedback}
            </p>
          )}

          {showImport && (
            <div className="space-y-2.5 pt-1">
              <textarea
                rows={4}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={'Paste a numbered or plain list:\n1. Ada Okafor\n2. Tunde Bakare'}
                className="w-full px-3 py-2 bg-[#FBF9F5] border border-[#CEC7B8] rounded-lg text-xs font-mono text-[#191716] placeholder:text-[#969188] outline-none focus:border-[#C83E23]"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#635F5A] font-mono">
                  {parsedPreview.length} name{parsedPreview.length === 1 ? '' : 's'} detected
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  disabled={parsedPreview.length === 0}
                  isLoading={isImporting}
                  loadingText="Importing..."
                  onClick={handleBulkImport}
                >
                  Import {parsedPreview.length > 0 ? parsedPreview.length : ''}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mode-specific Ledger Board with Organizer Powers */}
      <ListBoard
        kind={list.kind}
        entries={entries}
        stats={stats}
        allowSelfRemoval={true}
        requireLink={list.config.requireLink === true}
        isManager={true}
        isOpen={list.status === 'OPEN'}
        isRefreshing={isRefreshing}
        onRefresh={() => {
          setIsRefreshing(true);
          fetchLatest();
        }}
        onRemoveEntry={handleAdminRemoveEntry}
      />

      {/* WhatsApp & Sharing Actions */}
      {!isNew && (
        <div className="bg-white border border-[#E6E1D6] rounded-2xl p-4 shadow-xs space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#635F5A]">
            Share &amp; WhatsApp Export
          </h3>
          <ShareActions
            title={list.title}
            description={list.description}
            entries={entries}
            publicId={list.publicId}
            kind={list.kind}
            config={list.config}
            maxEntries={list.maxEntries}
          />
        </div>
      )}
    </div>
  );
}
