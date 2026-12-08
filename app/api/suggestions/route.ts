import { NextRequest, NextResponse } from 'next/server';
import { createServerAdminClient } from '@/lib/db/supabase-server';
import { DEVICE_COOKIE_NAME } from '@/lib/lists/snapshot';
import { hashToken } from '@/lib/utils/crypto';
import { FeatureCategory } from '@/lib/utils/validation';

export interface PublicFeatureSuggestion {
  id: number;
  category: FeatureCategory;
  message: string;
  authorName: string | null;
  status: 'NEW' | 'PLANNED' | 'SHIPPED';
  votes: number;
  hasVoted: boolean;
  createdAt: string;
}

const STATUS_RANK: Record<string, number> = {
  PLANNED: 0,
  NEW: 1,
  SHIPPED: 2,
};

export async function GET(request: NextRequest) {
  try {
    const supabase = createServerAdminClient();
    const deviceCookie = request.cookies.get(DEVICE_COOKIE_NAME)?.value;
    const viewerHash = deviceCookie ? hashToken(deviceCookie) : null;

    // Fetch public fields only (never expose contact or device_token_hash)
    const { data: rows, error } = await supabase
      .from('feature_requests')
      .select('id, category, message, author_name, status, created_at')
      .neq('status', 'ARCHIVED')
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      if (error.code === '42P01' || error.code === 'PGRST205') {
        return NextResponse.json({ suggestions: [] }, { headers: { 'Cache-Control': 'no-store' } });
      }
      console.error('Error fetching feature suggestions:', error);
      return NextResponse.json({ error: 'Failed to fetch suggestions' }, { status: 500 });
    }

    const requestIds = (rows ?? []).map((r) => r.id);
    const voteCounts = new Map<number, number>();
    const votedByViewer = new Set<number>();

    if (requestIds.length > 0) {
      const { data: votes, error: votesError } = await supabase
        .from('feature_request_votes')
        .select('request_id, device_token_hash')
        .in('request_id', requestIds);

      if (!votesError && votes) {
        for (const v of votes) {
          voteCounts.set(v.request_id, (voteCounts.get(v.request_id) ?? 0) + 1);
          if (viewerHash && v.device_token_hash === viewerHash) {
            votedByViewer.add(v.request_id);
          }
        }
      }
    }

    const suggestions: PublicFeatureSuggestion[] = (rows ?? [])
      .map((row) => ({
        id: Number(row.id),
        category: row.category as FeatureCategory,
        message: row.message,
        authorName: row.author_name ?? null,
        status: (row.status === 'PLANNED' || row.status === 'SHIPPED' ? row.status : 'NEW') as
          | 'NEW'
          | 'PLANNED'
          | 'SHIPPED',
        votes: voteCounts.get(row.id) ?? 0,
        hasVoted: votedByViewer.has(row.id),
        createdAt: row.created_at,
      }))
      .sort((a, b) => {
        const rankDiff = (STATUS_RANK[a.status] ?? 1) - (STATUS_RANK[b.status] ?? 1);
        if (rankDiff !== 0) return rankDiff;
        if (b.votes !== a.votes) return b.votes - a.votes;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

    return NextResponse.json(
      { suggestions },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('Unexpected error in GET /api/suggestions:', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
