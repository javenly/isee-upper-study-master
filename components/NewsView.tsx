'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Newspaper, RefreshCw, Pin, AlertCircle } from 'lucide-react';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

export interface NewsPostItem {
  id: string;
  title: string;
  body: string;
  category: 'update' | 'announcement' | 'event' | 'tip';
  author_name: string | null;
  is_pinned: boolean;
  published_at: string;
}

const CATEGORIES: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'update', label: 'Updates' },
  { id: 'announcement', label: 'Announcements' },
  { id: 'event', label: 'Events' },
  { id: 'tip', label: 'Study Tips' },
];

const CATEGORY_LABELS: Record<string, string> = {
  update: 'Update',
  announcement: 'Announcement',
  event: 'Event',
  tip: 'Study Tip',
};

function formatPostDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
}

export const NewsView: React.FC = () => {
  const [posts, setPosts] = useState<NewsPostItem[]>([]);
  const [category, setCategory] = useState<string>('all');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [configured, setConfigured] = useState<boolean>(isSupabaseConfigured);

  const fetchNews = useCallback(async (selectedCategory: string) => {
    setLoading(true);
    setError(null);

    try {
      const supabase = getSupabaseClient();
      if (supabase) {
        setConfigured(true);
        let query = supabase
          .from('vocab_news_posts')
          .select('id, title, body, category, author_name, is_pinned, published_at')
          .eq('is_published', true)
          .order('is_pinned', { ascending: false })
          .order('published_at', { ascending: false })
          .limit(50);

        if (selectedCategory !== 'all') {
          query = query.eq('category', selectedCategory);
        }

        const { data, error: queryError } = await query;
        if (queryError) {
          setError(queryError.message);
          setPosts([]);
        } else {
          setPosts((data || []) as NewsPostItem[]);
        }
        setLoading(false);
        return;
      }

      // Fallback to API route check
      const res = await fetch(`/api/news?category=${encodeURIComponent(selectedCategory)}`);
      const json = await res.json();
      setConfigured(Boolean(json.configured));
      if (!json.success && json.error) {
        setError(json.error);
      }
      setPosts(Array.isArray(json.posts) ? json.posts : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not load news.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNews(category);
  }, [category, fetchNews]);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">News</h1>
          <p className="text-sm text-slate-500 mt-1">
            Updates, announcements, and notes from Study Master.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchNews(category)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-1.5">
        {CATEGORIES.map((cat) => {
          const active = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Not configured notice */}
      {!configured && !loading && (
        <div className="p-4 rounded-lg border border-slate-200 bg-white text-sm text-slate-600 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-slate-900">News feed is not connected yet.</p>
            <p className="text-xs text-slate-500 mt-1">
              Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> to{' '}
              <code className="font-mono">.env.local</code> and create the{' '}
              <code className="font-mono">vocab_news_posts</code> table in Supabase. Any published row will appear here automatically.
            </p>
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="p-4 rounded-lg border border-red-200 bg-red-50 text-sm text-red-700 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading */}
      {loading ? (
        <div className="space-y-3">
          {[0, 1].map((n) => (
            <div key={n} className="p-5 rounded-lg border border-slate-200 bg-white space-y-2.5">
              <div className="h-4 w-48 bg-slate-100 rounded animate-pulse" />
              <div className="h-3 w-full bg-slate-100 rounded animate-pulse" />
              <div className="h-3 w-2/3 bg-slate-100 rounded animate-pulse" />
            </div>
          ))}
        </div>
      ) : configured && !error && posts.length === 0 ? (
        <div className="p-10 rounded-lg border border-dashed border-slate-300 bg-white text-center space-y-1.5">
          <Newspaper className="w-6 h-6 text-slate-400 mx-auto" />
          <p className="text-sm font-medium text-slate-900">No news posts yet</p>
          <p className="text-xs text-slate-500">
            Posts added to the <code className="font-mono">vocab_news_posts</code> table in Supabase will show up here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <article
              key={post.id}
              className="p-5 sm:p-6 rounded-lg border border-slate-200 bg-white space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                    {CATEGORY_LABELS[post.category] || post.category}
                  </span>
                  {post.is_pinned && (
                    <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                      <Pin className="w-3 h-3" />
                      Pinned
                    </span>
                  )}
                </div>
                <time dateTime={post.published_at}>{formatPostDate(post.published_at)}</time>
              </div>

              <h2 className="text-lg font-semibold text-slate-900 leading-snug">
                {post.title}
              </h2>

              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {post.body}
              </p>

              {post.author_name && (
                <div className="pt-2 border-t border-slate-100 text-xs text-slate-500">
                  Posted by {post.author_name}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
