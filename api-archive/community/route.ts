import { NextRequest, NextResponse } from 'next/server';
import {
  getCommunitySets,
  publishCommunitySet,
  toggleLikeCommunitySet,
  incrementDownloads,
  reportCommunitySet,
} from '@/lib/server/community-store';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || '';
  const category = searchParams.get('category') || 'all';
  const sort = (searchParams.get('sort') || 'popular') as 'popular' | 'newest' | 'words';

  const sets = getCommunitySets(q, category, sort);

  return NextResponse.json({
    success: true,
    sets,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = body.action || 'publish';

    if (action === 'publish') {
      const { title, description, category, categoryLabel, badgeColor, words, authorId, authorName, authorAvatar } = body;

      const result = publishCommunitySet({
        title,
        description,
        category,
        categoryLabel,
        badgeColor,
        words,
        authorId,
        authorName,
        authorAvatar,
      });

      if (!result.success) {
        return NextResponse.json(
          {
            success: false,
            error: result.error,
            flaggedWords: result.flaggedWords,
          },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        set: result.set,
      });
    }

    if (action === 'like') {
      const { setId, increment = true } = body;
      if (!setId) {
        return NextResponse.json({ error: 'setId is required' }, { status: 400 });
      }
      const likesCount = toggleLikeCommunitySet(setId, increment);
      return NextResponse.json({ success: true, likesCount });
    }

    if (action === 'download') {
      const { setId } = body;
      if (!setId) {
        return NextResponse.json({ error: 'setId is required' }, { status: 400 });
      }
      const downloadsCount = incrementDownloads(setId);
      return NextResponse.json({ success: true, downloadsCount });
    }

    if (action === 'report') {
      const { setId } = body;
      if (!setId) {
        return NextResponse.json({ error: 'setId is required' }, { status: 400 });
      }
      const result = reportCommunitySet(setId);
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Server error processing community request';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
