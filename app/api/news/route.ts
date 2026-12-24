import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/lib/supabase';
import { getSupabaseServerClient } from '@/lib/server/supabase-secret';

export const dynamic = 'force-dynamic';

export interface NewsPost {
  id: string;
  title: string;
  body: string;
  category: 'update' | 'announcement' | 'event' | 'tip';
  author_name: string | null;
  is_pinned: boolean;
  is_published: boolean;
  published_at: string;
  created_at: string;
  updated_at: string;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get('category') || 'all';

  // Use publishable client for public reads (enforces RLS)
  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json({
      success: true,
      configured: false,
      posts: [],
    });
  }

  let query = supabase
    .from('vocab_news_posts')
    .select('id, title, body, category, author_name, is_pinned, is_published, published_at, created_at, updated_at')
    .eq('is_published', true)
    .order('is_pinned', { ascending: false })
    .order('published_at', { ascending: false })
    .limit(50);

  if (category && category !== 'all') {
    query = query.eq('category', category);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json(
      { success: false, configured: true, error: error.message, posts: [] },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    configured: true,
    posts: (data || []) as NewsPost[],
  });
}

/**
 * Optional server-side news publishing endpoint using SUPABASE_SECRET_KEY.
 * Protected by NEWS_ADMIN_KEY header check so only the owner can post via API.
 */
export async function POST(req: NextRequest) {
  const expectedAdminKey = process.env.NEWS_ADMIN_KEY;
  const providedKey = req.headers.get('x-admin-key');

  if (!expectedAdminKey || providedKey !== expectedAdminKey) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase secret key is not configured on the server.' },
      { status: 500 }
    );
  }

  try {
    const body = await req.json();
    const title = String(body.title || '').trim();
    const postBody = String(body.body || '').trim();
    const category = ['update', 'announcement', 'event', 'tip'].includes(body.category)
      ? body.category
      : 'update';

    if (!title || !postBody) {
      return NextResponse.json({ error: 'title and body are required' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('vocab_news_posts')
      .insert({
        title,
        body: postBody,
        category,
        author_name: body.author_name ? String(body.author_name).trim() : 'Study Master Team',
        is_pinned: Boolean(body.is_pinned),
        is_published: body.is_published !== false,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, post: data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Invalid request';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
