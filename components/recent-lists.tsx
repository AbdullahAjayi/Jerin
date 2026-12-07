'use client';

import Link from 'next/link';
import { RecentListStorageItem } from '@/lib/types';
import { ExternalLink, ListChecks } from 'lucide-react';
import { useLocalStorageSync } from '@/lib/hooks/use-local-storage';
import { KIND_META } from '@/lib/lists/kinds';
import { KindIcon } from './kind-icon';

const EMPTY_RECENT_LISTS: RecentListStorageItem[] = [];

export function RecentLists() {
  const recentLists = useLocalStorageSync<RecentListStorageItem[]>(
    'jerin_created_lists',
    EMPTY_RECENT_LISTS
  );

  if (!recentLists || recentLists.length === 0) {
    return null;
  }

  return (
    <div className="mt-8 pt-6 border-t border-[#E6E1D6]">
      <div className="flex items-center gap-2 mb-3">
        <ListChecks className="w-4 h-4 text-[#635F5A]" />
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[#635F5A]">
          Your Recent Lists
        </h2>
      </div>

      <div className="bg-white border border-[#E6E1D6] rounded-xl divide-y divide-[#E6E1D6] overflow-hidden shadow-xs">
        {recentLists.slice(0, 6).map((item) => {
          const kind = item.kind ?? 'signup';
          const meta = KIND_META[kind];
          return (
            <div
              key={item.publicId}
              className="p-3.5 flex items-center justify-between gap-2 hover:bg-[#FBF9F5] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-8 h-8 rounded-lg bg-[#F4F0E8] text-[#635F5A] flex items-center justify-center shrink-0">
                  <KindIcon kind={kind} className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/l/${item.publicId}`}
                    className="font-medium text-sm text-[#191716] hover:text-[#C83E23] truncate block"
                  >
                    {item.title}
                  </Link>
                  <div className="flex items-center gap-2 text-[11px] text-[#969188] font-mono">
                    <span>{meta.label}</span>
                    <span>·</span>
                    <span>
                      {new Date(item.createdAt).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </div>
                </div>
              </div>

              <Link
                href={`/manage/${item.publicId}?token=${item.managementToken}`}
                className="text-xs font-medium px-3 py-1.5 bg-[#F4F0E8] hover:bg-[#EDE7DC] text-[#191716] rounded-md transition-colors flex items-center gap-1 min-h-[44px] shrink-0"
              >
                <span>Manage</span>
                <ExternalLink className="w-3 h-3 text-[#635F5A]" />
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
