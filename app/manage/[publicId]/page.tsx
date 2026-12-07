import { notFound } from 'next/navigation';
import { AppFooter } from '@/components/app-footer';
import { BrandHeader } from '@/components/brand-header';
import { ManageListView } from '@/components/manage-list-view';
import { buildManagementInfo, fetchEntries, fetchListRow, isManager, mapEntry } from '@/lib/lists/snapshot';
import { hashToken } from '@/lib/utils/crypto';
import { ShieldX } from 'lucide-react';
import Link from 'next/link';

interface ManagePageProps {
  params: Promise<{ publicId: string }>;
  searchParams: Promise<{ t?: string; token?: string; welcome?: string }>;
}

function TokenError({ publicId, title, body }: { publicId: string; title: string; body: string }) {
  return (
    <main className="flex-1 w-full max-w-lg mx-auto px-4 py-8">
      <BrandHeader />
      <div className="bg-white border border-[#FECACA] rounded-2xl p-8 text-center space-y-4 shadow-xs">
        <div className="w-12 h-12 rounded-full bg-[#FEF2F2] text-[#991B1B] flex items-center justify-center mx-auto">
          <ShieldX className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h1 className="text-lg font-bold text-[#191716]">{title}</h1>
          <p className="text-xs text-[#635F5A] max-w-xs mx-auto">{body}</p>
        </div>
        <div className="pt-2">
          <Link
            href={`/${publicId}`}
            className="inline-flex items-center min-h-[44px] text-xs font-semibold px-4 bg-[#F4F0E8] hover:bg-[#EDE7DC] text-[#191716] rounded-lg transition-colors"
          >
            Go to public list
          </Link>
        </div>
      </div>
    </main>
  );
}

export default async function ManagePage({ params, searchParams }: ManagePageProps) {
  const { publicId } = await params;
  const { t, token: legacyToken, welcome } = await searchParams;
  const token = t || legacyToken;

  if (!token) {
    return (
      <TokenError
        publicId={publicId}
        title="Organizer link required"
        body="This is a private organizer page. Open it with the organizer link you got when the list was created."
      />
    );
  }

  const list = await fetchListRow(publicId);
  if (!list) {
    notFound();
  }

  if (!isManager(list, token)) {
    return (
      <TokenError
        publicId={publicId}
        title="Invalid organizer link"
        body="The token in this URL does not match the organizer token for this list."
      />
    );
  }

  // Entries the organizer pasted in are "own" entries on this page
  const organizerHash = hashToken(`organizer:${token}`);
  const initialEntries = (await fetchEntries(list.id)).map((e) => mapEntry(e, organizerHash));
  const managementInfo = buildManagementInfo(list, initialEntries);

  return (
    <main className="flex-1 w-full max-w-lg mx-auto px-4 py-6 sm:py-10 flex flex-col justify-between">
      <div>
        <BrandHeader />
        <ManageListView
          list={managementInfo}
          initialEntries={initialEntries}
          managementToken={token}
          isNew={welcome === '1'}
        />
      </div>
      <AppFooter />
    </main>
  );
}
