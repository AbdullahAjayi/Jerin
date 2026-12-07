import { ImageResponse } from 'next/og';
import { buildListInfo, fetchEntries, fetchListRow, mapEntry } from '@/lib/lists/snapshot';
import { capacityLabel } from '@/lib/lists/logic';
import { KIND_META } from '@/lib/lists/kinds';

export const alt = 'Jerin shared list card';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

const STATUS_STYLE = {
  OPEN: { bg: '#F0FDF4', fg: '#166534', border: '#BBF7D0', label: '● Open' },
  FULL: { bg: '#FFF7ED', fg: '#9A3412', border: '#FED7AA', label: 'Full' },
  CLOSED: { bg: '#F3F4F6', fg: '#4B5563', border: '#E5E7EB', label: 'Closed' },
  EXPIRED: { bg: '#F3F4F6', fg: '#4B5563', border: '#E5E7EB', label: 'Ended' },
} as const;

export default async function Image({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  const list = await fetchListRow(publicId);

  let title = 'Shared List';
  let desc = 'One link for the whole group chat.';
  let label = '';
  let kindLabel = 'Open List';
  let cta = 'Tap to join';
  let status: keyof typeof STATUS_STYLE = 'OPEN';
  let progress: number | null = null;

  if (list) {
    const entries = list.access_code ? [] : (await fetchEntries(list.id)).map((e) => mapEntry(e, null));
    const { info, stats } = buildListInfo(list, entries);
    const meta = KIND_META[info.kind];
    title = info.title;
    desc = info.description || meta.tagline;
    label = list.access_code ? 'Protected list' : capacityLabel(info.kind, info.config, stats, info.maxEntries);
    kindLabel = meta.label;
    cta = meta.shareCta;
    status = info.status;
    if (!list.access_code && info.kind === 'signup' && info.maxEntries) {
      progress = Math.min(stats.count / info.maxEntries, 1);
    }
  }

  const s = STATUS_STYLE[status];

  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#FBF9F5',
          padding: '60px 80px',
          fontFamily: 'sans-serif',
          border: '16px solid #EDE7DC',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '8px',
                backgroundColor: '#C83E23',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                fontSize: '28px',
                fontWeight: 'bold',
              }}
            >
              J
            </div>
            <span style={{ fontSize: '32px', fontWeight: 'bold', color: '#191716' }}>Jerin</span>
            <span
              style={{
                marginLeft: '12px',
                fontSize: '20px',
                color: '#635F5A',
                backgroundColor: '#EDE7DC',
                padding: '6px 16px',
                borderRadius: '8px',
              }}
            >
              {kindLabel}
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              backgroundColor: s.bg,
              color: s.fg,
              border: `2px solid ${s.border}`,
              padding: '8px 20px',
              borderRadius: '999px',
              fontSize: '20px',
              fontWeight: 600,
            }}
          >
            {s.label}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', margin: '32px 0' }}>
          <div
            style={{
              fontSize: '60px',
              fontWeight: 'bold',
              color: '#191716',
              lineHeight: 1.12,
              maxHeight: '140px',
              overflow: 'hidden',
              display: 'flex',
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: '26px',
              color: '#635F5A',
              lineHeight: 1.4,
              maxHeight: '74px',
              overflow: 'hidden',
              display: 'flex',
            }}
          >
            {desc}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {progress !== null && (
            <div
              style={{
                display: 'flex',
                width: '100%',
                height: '14px',
                backgroundColor: '#EDE7DC',
                borderRadius: '999px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${Math.max(progress * 100, 2)}%`,
                  height: '100%',
                  backgroundColor: '#C83E23',
                }}
              />
            </div>
          )}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderTop: '2px solid #E6E1D6',
              paddingTop: '28px',
            }}
          >
            <div style={{ fontSize: '30px', fontFamily: 'monospace', fontWeight: 'bold', color: '#C83E23' }}>
              {label}
            </div>
            <div style={{ fontSize: '22px', color: '#969188' }}>{cta}</div>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
