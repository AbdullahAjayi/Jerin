'use client';

import { useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { DbListStatus, ListConfig, ListKind, SlotDefinition } from '@/lib/types';
import { updateList, deleteList } from '@/lib/actions/manage-list';
import { Lock, Unlock, Settings, Trash2, Key, Plus, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { notifyStorageUpdate } from '@/lib/hooks/use-local-storage';

interface CreatorControlsProps {
  publicId: string;
  managementToken: string;
  kind: ListKind;
  config: ListConfig;
  initialTitle: string;
  initialDescription?: string | null;
  initialStatus: DbListStatus;
  initialMaxEntries?: number | null;
  initialOnePerDevice?: boolean;
  accessCode?: string | null;
  onUpdated?: () => void;
}

export function CreatorControls({
  publicId,
  managementToken,
  kind,
  config,
  initialTitle,
  initialDescription,
  initialStatus,
  initialMaxEntries,
  initialOnePerDevice = false,
  accessCode,
  onUpdated,
}: CreatorControlsProps) {
  const router = useRouter();
  const [status, setStatus] = useState<DbListStatus>(initialStatus);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Edit form state
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription || '');
  const [maxEntries, setMaxEntries] = useState<string>(
    initialMaxEntries ? initialMaxEntries.toString() : ''
  );
  const [onePerDevice, setOnePerDevice] = useState<boolean>(initialOnePerDevice);
  const [slots, setSlots] = useState<Array<{ key: string; label: string; capacity: string }>>(
    (config.slots ?? []).map((s) => ({
      key: s.key,
      label: s.label,
      capacity: s.capacity ? String(s.capacity) : '',
    }))
  );
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const handleToggleStatus = async () => {
    const nextStatus = status === 'ACTIVE' ? 'CLOSED' : 'ACTIVE';
    setIsUpdatingStatus(true);
    setActionError(null);
    try {
      const res = await updateList(publicId, managementToken, { status: nextStatus });
      if (res.success) {
        setStatus(nextStatus);
        onUpdated?.();
        router.refresh();
      } else {
        setActionError(res.error || 'Failed to update status.');
      }
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setEditError('Title is required.');
      return;
    }

    setIsSavingEdit(true);
    setEditError(null);

    const parsedMax = maxEntries ? parseInt(maxEntries, 10) : null;
    let nextConfig: ListConfig | undefined;

    if (kind === 'slots') {
      const cleanSlots: SlotDefinition[] = slots
        .map((s) => ({
          key: s.key,
          label: s.label.trim(),
          capacity: s.capacity.trim() ? Math.max(1, parseInt(s.capacity, 10) || 1) : null,
        }))
        .filter((s) => s.label.length > 0);
      if (cleanSlots.length === 0) {
        setEditError('Keep at least one item.');
        setIsSavingEdit(false);
        return;
      }
      nextConfig = { slots: cleanSlots };
    }

    try {
      const res = await updateList(publicId, managementToken, {
        title: title.trim(),
        description: description.trim() || null,
        maxEntries: kind === 'signup' ? parsedMax : undefined,
        onePerDevice,
        config: nextConfig,
      });

      if (res.success) {
        setShowEditModal(false);
        onUpdated?.();
        router.refresh();
      } else {
        setEditError(res.error || 'Failed to save changes.');
      }
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeleteList = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 3500);
      return;
    }

    setActionError(null);
    try {
      const res = await deleteList(publicId, managementToken);
      if (res.success) {
        try {
          const stored = localStorage.getItem('jerin_created_lists');
          if (stored) {
            const list = JSON.parse(stored);
            const filtered = list.filter((item: { publicId: string }) => item.publicId !== publicId);
            localStorage.setItem('jerin_created_lists', JSON.stringify(filtered));
            notifyStorageUpdate();
          }
        } catch {
          // Ignore
        }
        router.push('/');
      } else {
        setActionError(res.error || 'Failed to delete list.');
      }
    } catch {
      setActionError('Network error while deleting list.');
    }
  };

  return (
    <div className="space-y-3">
      {actionError && (
        <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-medium rounded-lg p-3">
          {actionError}
        </div>
      )}

      {/* Ruled organizer toolbar */}
      <div className="bg-white border border-[#E6E1D6] rounded-lg divide-x divide-[#E6E1D6] grid grid-cols-3 overflow-hidden">
        <button
          type="button"
          onClick={handleToggleStatus}
          disabled={isUpdatingStatus}
          className="min-h-[44px] px-3 flex items-center justify-center gap-1.5 text-xs font-medium text-[#191716] hover:bg-[#FBF9F5] active:bg-[#F4F0E8] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          {status === 'ACTIVE' ? (
            <>
              <Lock className="w-3.5 h-3.5 text-[#635F5A] shrink-0" />
              <span>{isUpdatingStatus ? 'Closing...' : 'Close List'}</span>
            </>
          ) : (
            <>
              <Unlock className="w-3.5 h-3.5 text-[#166534] shrink-0" />
              <span>{isUpdatingStatus ? 'Opening...' : 'Reopen List'}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => setShowEditModal(true)}
          className="min-h-[44px] px-3 flex items-center justify-center gap-1.5 text-xs font-medium text-[#191716] hover:bg-[#FBF9F5] active:bg-[#F4F0E8] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Settings className="w-3.5 h-3.5 text-[#635F5A] shrink-0" />
          <span>Edit</span>
        </button>

        <button
          type="button"
          onClick={handleDeleteList}
          className={`min-h-[44px] px-3 flex items-center justify-center gap-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            confirmDelete
              ? 'bg-[#FEF2F2] text-[#991B1B] font-semibold'
              : 'text-[#635F5A] hover:text-[#991B1B] hover:bg-[#FEF2F2]/60'
          }`}
        >
          <Trash2 className="w-3.5 h-3.5 shrink-0" />
          <span>{confirmDelete ? 'Confirm' : 'Delete'}</span>
        </button>
      </div>

      {/* Access Code display reminder if protected */}
      {accessCode && (
        <div className="bg-white border border-[#E6E1D6] rounded-xl p-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Key className="w-4 h-4 text-[#C83E23]" />
            <span className="text-xs font-semibold text-[#635F5A]">Participant Access Code:</span>
          </div>
          <span className="font-mono text-base font-bold tracking-widest text-[#191716] px-2.5 py-0.5 bg-[#F4F0E8] rounded border border-[#E6E1D6]">
            {accessCode}
          </span>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 bg-[#191716]/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-6 w-full max-w-md shadow-xl space-y-4 my-auto">
            <h2 className="text-lg font-bold text-[#191716]">Edit List Details</h2>

            {editError && (
              <p className="text-xs text-[#C83E23] font-medium bg-[#FEF2F2] p-2.5 rounded-lg border border-[#FECACA]">
                {editError}
              </p>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <Input
                label="List Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={100}
                required
              />

              <div className="space-y-1">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#635F5A]">
                  Description
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={500}
                  rows={2}
                  className="w-full px-3.5 py-2 bg-white border border-[#CEC7B8] rounded-lg text-sm text-[#191716] outline-none focus:border-[#C83E23] focus:ring-1 focus:ring-[#C83E23]"
                />
              </div>

              {kind === 'signup' && (
                <Input
                  label="Maximum Names (optional)"
                  type="number"
                  min="1"
                  max="1000"
                  value={maxEntries}
                  onChange={(e) => setMaxEntries(e.target.value)}
                  placeholder="Unlimited"
                />
              )}

              <div className="flex items-center justify-between py-2 border-y border-[#E6E1D6]">
                <div className="pr-3">
                  <span className="font-semibold text-xs text-[#191716] block">
                    Limit to one entry per device
                  </span>
                  <span className="text-[#969188] text-[11px]">
                    Stop repeat submissions from the same browser
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={onePerDevice}
                  onChange={(e) => setOnePerDevice(e.target.checked)}
                  className="w-5 h-5 accent-[#C83E23] cursor-pointer shrink-0"
                />
              </div>

              {kind === 'slots' && (
                <div className="space-y-2">
                  <span className="block text-xs font-semibold uppercase tracking-wider text-[#635F5A]">
                    Items to Claim
                  </span>
                  <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                    {slots.map((s) => (
                      <div key={s.key} className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={s.label}
                          onChange={(e) =>
                            setSlots((prev) =>
                              prev.map((item) =>
                                item.key === s.key ? { ...item, label: e.target.value } : item
                              )
                            )
                          }
                          maxLength={60}
                          className="flex-1 min-w-0 min-h-[40px] px-2.5 bg-white border border-[#CEC7B8] rounded-lg text-[16px] sm:text-xs text-[#191716]"
                        />
                        <input
                          type="number"
                          inputMode="numeric"
                          min="1"
                          max="500"
                          placeholder="∞"
                          value={s.capacity}
                          onChange={(e) =>
                            setSlots((prev) =>
                              prev.map((item) =>
                                item.key === s.key ? { ...item, capacity: e.target.value } : item
                              )
                            )
                          }
                          className="w-11 sm:w-12 shrink-0 min-h-[40px] px-1 bg-white border border-[#CEC7B8] rounded-lg text-[16px] sm:text-xs font-mono text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                        <button
                          type="button"
                          onClick={() => setSlots((prev) => prev.filter((item) => item.key !== s.key))}
                          disabled={slots.length <= 1}
                          className="min-h-[40px] w-9 shrink-0 flex items-center justify-center text-[#969188] hover:text-[#C83E23] disabled:opacity-30 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                  {slots.length < 40 && (
                    <button
                      type="button"
                      onClick={() =>
                        setSlots((prev) => [
                          ...prev,
                          { key: `s${Date.now().toString(36)}`, label: '', capacity: '1' },
                        ])
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#C83E23] py-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add item</span>
                    </button>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="subtle"
                  onClick={() => setShowEditModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={isSavingEdit}
                  loadingText="Saving..."
                >
                  Save Changes
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
