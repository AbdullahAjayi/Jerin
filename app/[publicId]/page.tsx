import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import { AppFooter } from '@/components/app-footer';
import { BrandHeader } from '@/components/brand-header';
import { PublicListView } from '@/components/public-list-view';
import { PublicListEntry } from '@/lib/types';
import {
  accessCookieName,
  buildListInfo,
  DEVICE_COOKIE_NAME,
  expectedAccessToken,
  fetchEntries,
  fetchListRow,
  mapEntry,
} from '@/lib/lists/snapshot';
import { hashToken } from '@/lib/utils/crypto';
import { capacityLabel } from '@/lib/lists/logic';
import { KIND_META } from '@/lib/lists/kinds';

interface PageProps {
  params: Promise<{ publicId: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { publicId } = await params;
  const list = await fetchListRow(publicId);

  if (!list) {
    return { title: 'List Not Found' };
  }

  const entries = list.access_code ? [] : (await fetchEntries(list.id)).map((e) => mapEntry(e, null));
  const { info, stats } = buildListInfo(list, entries);
  const meta = KIND_META[info.kind];
  const label = list.access_code
    ? 'Protected list'
    : capacityLabel(info.kind, info.config, stats, info.maxEntries);

  return {
    title: `${list.title} (${label})`,
    description: list.description
      ? `${list.description} • ${label}. ${meta.shareCta}`
      : `${meta.label}: ${label}. ${meta.shareCta}`,
    openGraph: {
      title: list.title,
      description: `${label} • ${meta.shareCta}`,
      type: 'website',
      siteName: 'Jerin',
    },
  };
}

export default async function PublicListPage({ params }: PageProps) {
  const { publicId } = await params;
  const list = await fetchListRow(publicId);

  if (!list) {
    notFound();
  }

  const cookieStore = await cookies();

  // Access-code gate
  let requiresAccessCode = false;
  if (list.access_code) {
    const accessCookie = cookieStore.get(accessCookieName(publicId))?.value;
    if (!accessCookie || accessCookie !== expectedAccessToken(list.access_code, publicId)) {
      requiresAccessCode = true;
    }
  }

  // Resolve initial `isOwn` from HttpOnly device cookie; client polling also sends localStorage token
  const deviceCookie = cookieStore.get(DEVICE_COOKIE_NAME)?.value;
  const viewerDeviceHash = deviceCookie ? hashToken(deviceCookie) : null;
  let initialEntries: PublicListEntry[] = [];
  if (!requiresAccessCode) {
    initialEntries = (await fetchEntries(list.id)).map((e) => mapEntry(e, null, viewerDeviceHash));
  }

  const { info } = buildListInfo(list, initialEntries);

  return (
    <main className="flex-1 w-full max-w-lg mx-auto px-4 py-6 sm:py-10 flex flex-col justify-between">
      <div>
        <BrandHeader />
        <PublicListView
          initialList={info}
          initialEntries={initialEntries}
          initialRequiresAccessCode={requiresAccessCode}
        />
      </div>
      <AppFooter />
    </main>
  );
}
