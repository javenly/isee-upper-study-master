'use client';

import React, { useState } from 'react';
import { X, RefreshCw, Pin, Newspaper, AlertCircle } from 'lucide-react';
import { NewsPostItem } from './NewsView';

interface NewsSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  posts: NewsPostItem[];
  loading: boolean;
  error: string | null;
  configured: boolean;
  onRefresh: () => void;
  lastSeenIds: Record<string, boolean>;
}

const CATEGORIES: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'update', label: 'Updates' },
  { id: 'announcement', label: 'Announcements' },
  { id: 'event', label: 'Events' },
  { id: 'tip', label: 'Tips' },
];

const CATEGORY_LABELS: Record<string, string> = {
  update: 'Update',
  announcement: 'Announcement',
  event: 'Event',
  tip: 'Tip',
};

function formatPostDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export const NewsSidebar: React.FC<NewsSidebarProps> = ({
  isOpen,
  onClose,
  posts,
  loading,
  error,
  configured,
  onRefresh,
  lastSeenIds,
}) => {
  const [category, setCategory] = useState('all');

  if (!isOpen) return null;

  const filteredPosts =
    category === 'all' ? posts : posts.filter((p) => p.category === category);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Subtle backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/25 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over right sidebar */}
      <aside
        role="dialog"
        aria-label="News and updates"
        className="relative z-10 w-full max-w-sm sm:max-w-md h-full bg-[#faf9f6] border-l border-[#e6e3dc] shadow-xl flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#e6e3dc] bg-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <Newspaper className="w-4 h-4 text-zinc-700" strokeWidth={1.75} />
            <h2 className="font-serif text-lg font-medium text-zinc-950">News &amp; Updates</h2>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              title="Refresh news"
              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Close news sidebar"
              aria-label="Close"
              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Filter */}
        <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap gap-1.5 shrink-0">
          {CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {!configured && !loading && (
            <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-600 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
              <span>
                Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> to{' '}
                <code className="font-mono">.env.local</code> to connect{' '}
                <code className="font-mono">vocab_news_posts</code>.
              </span>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {loading && posts.length === 0 ? (
            <div className="space-y-3">
              {[0, 1].map((n) => (
                <div key={n} className="p-4 rounded-lg border border-slate-200 space-y-2">
                  <div className="h-3.5 w-32 bg-slate-100 rounded animate-pulse" />
                  <div className="h-3 w-full bg-slate-100 rounded animate-pulse" />
                  <div className="h-3 w-2/3 bg-slate-100 rounded animate-pulse" />
                </div>
              ))}
            </div>
          ) : configured && !error && filteredPosts.length === 0 ? (
            <div className="py-12 text-center space-y-1.5">
              <Newspaper className="w-6 h-6 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-700">No news yet</p>
              <p className="text-xs text-slate-500">
                New posts from <code className="font-mono">vocab_news_posts</code> will pop up here automatically.
              </p>
            </div>
          ) : (
            filteredPosts.map((post) => {
              const isNew = !lastSeenIds[post.id];
              return (
                <article
                  key={post.id}
                  className={`p-4 rounded-lg border space-y-2 ${
                    isNew
                      ? 'border-sky-300 bg-sky-50/40'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                        {CATEGORY_LABELS[post.category] || post.category}
                      </span>
                      {post.is_pinned && (
                        <span className="inline-flex items-center gap-0.5 text-slate-700 font-medium">
                          <Pin className="w-3 h-3" />
                          Pinned
                        </span>
                      )}
                      {isNew && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-600 text-white font-semibold uppercase tracking-wide text-[10px]">
                          New
                        </span>
                      )}
                    </div>
                    <time dateTime={post.published_at}>{formatPostDate(post.published_at)}</time>
                  </div>

                  <h3 className="text-sm font-semibold text-slate-900 leading-snug">
                    {post.title}
                  </h3>

                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                    {post.body}
                  </p>

                  {post.author_name && (
                    <div className="pt-1.5 text-[11px] text-slate-400">
                      — {post.author_name}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span>{posts.length} {posts.length === 1 ? 'post' : 'posts'}</span>
          <button
            type="button"
            onClick={onClose}
            className="font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
          >
            Done
          </button>
        </div>
      </aside>
    </div>
  );
};
