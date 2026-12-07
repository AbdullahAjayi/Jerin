'use client';

import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { JoinPayload, PublicListEntry, PublicListInfo } from '@/lib/types';
import { ListHeader } from './list-header';
import { JoinForm } from './join-form';
import { ListBoard } from './list-board';
import { ShareActions } from './share-actions';
import { AccessCodeModal } from './access-code-modal';
import { joinList } from '@/lib/actions/join-list';
import { removeEntry } from '@/lib/actions/remove-entry';
import { useLocalStorageSync } from '@/lib/hooks/use-local-storage';
import { capacityLabel, computeStats } from '@/lib/lists/logic';

interface PublicListViewProps {
  initialList: PublicListInfo;
  initialEntries: PublicListEntry[];
  initialRequiresAccessCode: boolean;
}

export function PublicListView({
  initialList,
  initialEntries,
  initialRequiresAccessCode,
}: PublicListViewProps) {
  const [list, setList] = useState<PublicListInfo>(initialList);
  const [entries, setEntries] = useState<PublicListEntry[]>(initialEntries);
  const [requiresCode, setRequiresCode] = useState(initialRequiresAccessCode);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedSlotKey, setSelectedSlotKey] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const isFetchingRef = useRef(false);

  // Sync participant token via React 19 external store hook
  const participantToken = useLocalStorageSync<string>(
    'jerin_participant_token',
    '',
    useCallback(() => 'pt_' + crypto.randomUUID(), [])
  );

  const stats = useMemo(
    () => computeStats(list.kind, list.config, entries, list.maxEntries),
    [list.kind, list.config, entries, list.maxEntries]
  );

  const capLabel = useMemo(
    () => capacityLabel(list.kind, list.config, stats, list.maxEntries),
    [list.kind, list.config, stats, list.maxEntries]
  );

  const effectiveSlotKey = useMemo(() => {
    if (list.kind !== 'slots') return null;
    if (selectedSlotKey && stats.slots.some((s) => s.key === selectedSlotKey && !s.isFull)) {
      return selectedSlotKey;
    }
    return stats.slots.find((s) => !s.isFull)?.key ?? null;
  }, [list.kind, stats.slots, selectedSlotKey]);

  const fetchLatest = useCallback(async () => {
    if (requiresCode || isFetchingRef.current) return;
    isFetchingRef.current = true;

    try {
      const headers: Record<string, string> = {};
      if (participantToken) {
        headers['x-participant-token'] = participantToken;
      }

      const res = await fetch(`/api/lists/${list.publicId}`, {
        headers,
        cache: 'no-store',
      });

      if (res.ok) {
        const data = await res.json();
        setList(data.list);
        setEntries(data.entries);
      } else if (res.status === 403) {
        setRequiresCode(true);
      }
    } catch (err) {
      console.warn('Background poll error:', err);
    } finally {
      isFetchingRef.current = false;
      setIsRefreshing(false);
    }
  }, [list.publicId, requiresCode, participantToken]);

  // Background polling every 12 seconds when the tab is visible
  useEffect(() => {
    if (requiresCode) return;

    const timer = setTimeout(() => {
      fetchLatest();
    }, 100);

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchLatest();
      }
    }, 12000);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [fetchLatest, requiresCode]);

  const handleManualRefresh = () => {
    setIsRefreshing(true);
    fetchLatest();
  };

  const handleJoin = async (payload: JoinPayload) => {
    setBannerError(null);
    const res = await joinList({
      publicId: list.publicId,
      name: payload.name,
      participantToken,
      slotKey: payload.slotKey,
      claimUrl: payload.claimUrl,
    });

    if (res.success && res.entry) {
      const saved = res.entry;
      setEntries((prev) => [...prev, saved]);
      // Re-sync derived status/counts from server on next tick
      setTimeout(() => fetchLatest(), 150);
      return { success: true };
    }

    return {
      success: false,
      message: res.message || 'Could not save your entry.',
    };
  };

  const handleRemoveOwnEntry = async (entryId: number) => {
    setBannerError(null);
    const res = await removeEntry({
      publicId: list.publicId,
      entryId,
      participantToken,
    });

    if (res.success) {
      setEntries((prev) => prev.filter((e) => e.id !== entryId));
      setTimeout(() => fetchLatest(), 150);
    } else {
      setBannerError(res.error || 'Failed to remove entry.');
    }
  };

  const handlePickSlot = (slotKey: string) => {
    setSelectedSlotKey(slotKey);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-6">
      {requiresCode && (
        <AccessCodeModal
          publicId={list.publicId}
          listTitle={list.title}
          onSuccess={() => {
            setRequiresCode(false);
            fetchLatest();
          }}
        />
      )}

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

      {/* Participation Form */}
      <div className="bg-white border border-[#E6E1D6] rounded-2xl p-4 shadow-xs">
        <JoinForm
          kind={list.kind}
          stats={stats}
          status={list.status}
          onSubmit={handleJoin}
          allowSelfRemoval={list.allowSelfRemoval}
          onePerDevice={list.onePerDevice}
          requireLink={list.config.requireLink === true}
          ownEntry={entries.find((e) => e.isOwn) ?? null}
          selectedSlotKey={effectiveSlotKey}
          onSelectSlot={setSelectedSlotKey}
        />
      </div>

      {/* Mode-specific Ledger Board */}
      <ListBoard
        kind={list.kind}
        entries={entries}
        stats={stats}
        allowSelfRemoval={list.allowSelfRemoval}
        requireLink={list.config.requireLink === true}
        isOpen={list.status === 'OPEN'}
        isRefreshing={isRefreshing}
        onRefresh={handleManualRefresh}
        onRemoveEntry={handleRemoveOwnEntry}
        onSelectSlot={handlePickSlot}
        selectedSlotKey={effectiveSlotKey}
      />

      {/* WhatsApp & Sharing Actions */}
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
    </div>
  );
}
