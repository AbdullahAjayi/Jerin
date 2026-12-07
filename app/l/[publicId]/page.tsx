import { Suspense } from 'react';
import { redirect } from 'next/navigation';

async function RedirectToShortUrl({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await params;
  return redirect(`/${publicId}`);
}

export default function LegacyListRedirect({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <RedirectToShortUrl params={params} />
    </Suspense>
  );
}
