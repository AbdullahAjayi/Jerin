import { ComputedListStatus, ListKind } from '@/lib/types';
import { KIND_META } from '@/lib/lists/kinds';
import { StatusBadge } from './ui/badge';
import { KindIcon } from './kind-icon';

interface ListHeaderProps {
  kind?: ListKind;
  title: string;
  creatorName?: string | null;
  description?: string | null;
  status: ComputedListStatus;
  entryCount: number;
  maxEntries?: number | null;
  expiresAt?: string | null;
  capacityText?: string;
}

export function ListHeader({
  kind = 'signup',
  title,
  creatorName,
  description,
  status,
  entryCount,
  maxEntries,
  expiresAt,
  capacityText,
}: ListHeaderProps) {
  const isExpired = expiresAt && new Date(expiresAt) <= new Date();
  const meta = KIND_META[kind];

  return (
    <div className="space-y-3 pb-4 border-b border-[#E6E1D6]">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <StatusBadge
          status={status}
          entryCount={entryCount}
          maxEntries={maxEntries}
          labelOverride={capacityText}
        />

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F4F0E8] text-[#635F5A] text-[11px] font-medium">
            <KindIcon kind={kind} className="w-3 h-3" />
            <span>{meta.label}</span>
          </span>
          {expiresAt && !isExpired && (
            <span className="text-xs text-[#969188] font-mono">
              Ends{' '}
              {new Date(expiresAt).toLocaleDateString([], {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#191716] leading-snug break-words">
          {title}
        </h1>
        {creatorName && (
          <p className="text-xs text-[#635F5A]">
            Organized by <span className="font-medium text-[#191716]">{creatorName}</span>
          </p>
        )}
        {description && (
          <p className="text-sm text-[#635F5A] leading-relaxed whitespace-pre-line break-words">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}
