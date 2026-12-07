import { NextRequest, NextResponse } from 'next/server';
import { hashToken } from '@/lib/utils/crypto';
import {
  accessCookieName,
  buildListInfo,
  DEVICE_COOKIE_NAME,
  expectedAccessToken,
  fetchEntries,
  fetchListRow,
  isManager,
  mapEntry,
} from '@/lib/lists/snapshot';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ publicId: string }> }
) {
  try {
    const { publicId } = await params;
    const list = await fetchListRow(publicId);

    if (!list) {
      return NextResponse.json({ error: 'List not found' }, { status: 404 });
    }

    // Organizers polling from the dashboard bypass the participant access code.
    const manager = isManager(list, request.headers.get('x-management-token'));

    if (list.access_code && !manager) {
      const accessCookie = request.cookies.get(accessCookieName(publicId))?.value;
      if (!accessCookie || accessCookie !== expectedAccessToken(list.access_code, publicId)) {
        return NextResponse.json(
          {
            requiresAccessCode: true,
            publicId: list.public_id,
            title: list.title,
            entries: [],
          },
          { status: 403 }
        );
      }
    }

    const rawEntries = await fetchEntries(list.id);

    // Resolve `isOwn` server-side via participant token or HttpOnly device cookie
    const clientParticipantToken = request.headers.get('x-participant-token');
    const viewerHash = clientParticipantToken ? hashToken(clientParticipantToken) : null;
    const deviceCookie = request.cookies.get(DEVICE_COOKIE_NAME)?.value;
    const viewerDeviceHash = deviceCookie ? hashToken(deviceCookie) : null;
    const entries = rawEntries.map((e) => mapEntry(e, viewerHash, viewerDeviceHash));
    const { info } = buildListInfo(list, entries);

    return NextResponse.json(
      { list: info, entries },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('Unexpected error in GET /api/lists/[publicId]:', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
