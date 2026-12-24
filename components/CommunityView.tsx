'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { CommunitySet, VocabSet, UserProfile } from '@/lib/types';
import { checkSetAppropriateness } from '@/lib/moderation';
import {
  Search,
  Plus,
  Heart,
  Flag,
  BookmarkPlus,
  Check,
  Volume2,
  X,
  Sparkles,
  ShieldCheck,
  ShieldAlert,
  BookOpen,
  Share2,
  Users,
  Eye,
  RefreshCw,
  FolderPlus,
  AlertTriangle
} from 'lucide-react';
import { playSound, speakWord, triggerHaptic } from '@/lib/audio';
import confetti from 'canvas-confetti';
import { PublicProfileModal, PublicScholarUser } from '@/components/PublicProfileModal';

interface CommunityViewProps {
  customSets: VocabSet[];
  profile: UserProfile;
  onSaveCustomSet: (set: VocabSet) => void;
  onLaunchStudy: (setId: string) => void;
  onUpdatePoints: (xp: number, gems?: number) => void;
}

export const CommunityView: React.FC<CommunityViewProps> = ({
  customSets,
  profile,
  onSaveCustomSet,
  onLaunchStudy,
  onUpdatePoints,
}) => {
  const [communitySets, setCommunitySets] = useState<CommunitySet[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'popular' | 'newest' | 'words'>('popular');

  // Liked and Reported Set tracking (persisted in local state)
  const [likedSetIds, setLikedSetIds] = useState<Record<string, boolean>>({});
  const [reportedSetIds, setReportedSetIds] = useState<Record<string, boolean>>({});
  const [savedSetIds, setSavedSetIds] = useState<Record<string, boolean>>({});

  // Modals state
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [inspectingSet, setInspectingSet] = useState<CommunitySet | null>(null);
  const [reportModalSet, setReportModalSet] = useState<CommunitySet | null>(null);
  const [reportSuccessMessage, setReportSuccessMessage] = useState('');
  const [viewingScholar, setViewingScholar] = useState<PublicScholarUser | null>(null);

  // Share Set Form state
  const [selectedCustomSetId, setSelectedCustomSetId] = useState<string>(customSets[0]?.id || '');
  const [shareTitle, setShareTitle] = useState('');
  const [shareDescription, setShareDescription] = useState('');
  const [shareCategoryLabel, setShareCategoryLabel] = useState('Custom Deck');
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [publishSuccess, setPublishSuccess] = useState(false);

  // Fetch community sets from API
  useEffect(() => {
    let active = true;

    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams();
        if (searchQuery) params.set('q', searchQuery);
        if (selectedCategory !== 'all') params.set('category', selectedCategory);
        params.set('sort', sortBy);

        const res = await fetch(`/api/community?${params.toString()}`);
        if (res.ok && active) {
          const data = await res.json();
          if (data.success && Array.isArray(data.sets)) {
            setCommunitySets(data.sets);
          }
        }
      } catch {
        // Fallback
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }, searchQuery ? 300 : 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchQuery, selectedCategory, sortBy]);

  const handleOpenShareModal = () => {
    if (customSets.length === 0) {
      alert('You have no custom decks yet. Create a custom deck first in the "Vocab Sets" tab, then you can share it with the community!');
      return;
    }
    const target = customSets.find((s) => s.id === selectedCustomSetId) || customSets[0];
    if (target) {
      setSelectedCustomSetId(target.id);
      setShareTitle(target.title);
      setShareDescription(target.description || `A vocabulary set featuring ${target.words.length} essential words.`);
      setShareCategoryLabel(target.categoryLabel || 'Custom Deck');
    }
    setPublishError('');
    setIsShareModalOpen(true);
    playSound('click', profile.soundEnabled);
  };

  const handleSelectSetToShare = (setId: string) => {
    setSelectedCustomSetId(setId);
    const found = customSets.find((s) => s.id === setId);
    if (found) {
      setShareTitle(found.title);
      setShareDescription(found.description || `A vocabulary set featuring ${found.words.length} essential words.`);
      setShareCategoryLabel(found.categoryLabel || 'Custom Deck');
      setPublishError('');
    }
  };

  // Target set for sharing
  const chosenSetToShare = useMemo(() => {
    return customSets.find((s) => s.id === selectedCustomSetId) || customSets[0];
  }, [selectedCustomSetId, customSets]);

  // Live client-side appropriateness validation on the share modal
  const liveModeration = useMemo(() => {
    if (!chosenSetToShare) {
      return { isAppropriate: false, flaggedWords: [], summaryMessage: 'Please select a vocabulary deck to share.' };
    }
    return checkSetAppropriateness(shareTitle, shareDescription, chosenSetToShare.words);
  }, [shareTitle, shareDescription, chosenSetToShare]);

  // Aggregate community authors for quick scholar profile exploration
  const topAuthors = useMemo(() => {
    const authorMap = new Map<string, { id: string; name: string; avatar: string; deckCount: number; totalLikes: number }>();
    communitySets.forEach((s) => {
      const existing = authorMap.get(s.authorName);
      if (existing) {
        existing.deckCount += 1;
        existing.totalLikes += s.likesCount;
      } else {
        authorMap.set(s.authorName, {
          id: s.authorId,
          name: s.authorName,
          avatar: s.authorAvatar || '🎓',
          deckCount: 1,
          totalLikes: s.likesCount,
        });
      }
    });
    return Array.from(authorMap.values()).slice(0, 8);
  }, [communitySets]);

  // Action: Handle Like
  const handleToggleLike = async (setId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const currentlyLiked = !!likedSetIds[setId];
    const newLikedState = !currentlyLiked;

    // Optimistic UI update
    setLikedSetIds((prev) => ({ ...prev, [setId]: newLikedState }));
    setCommunitySets((prev) =>
      prev.map((s) => (s.id === setId ? { ...s, likesCount: Math.max(0, s.likesCount + (newLikedState ? 1 : -1)) } : s))
    );

    if (newLikedState) {
      playSound('pop', profile.soundEnabled);
      triggerHaptic(15);
    }

    try {
      await fetch('/api/community', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'like',
          setId,
          increment: newLikedState,
        }),
      });
    } catch {
      // Ignore background like error
    }
  };

  // Action: Handle Save to My Sets
  const handleSaveToMySets = (set: CommunitySet, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (savedSetIds[set.id]) return;

    const importedDeck: VocabSet = {
      id: `custom_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title: set.title,
      subtitle: `Imported from ${set.authorName} on Study Master Community`,
      category: 'custom',
      categoryLabel: set.categoryLabel || 'Community Deck',
      description: set.description,
      badgeColor: set.badgeColor || 'indigo',
      isCustom: true,
      createdAt: Date.now(),
      words: set.words,
    };

    onSaveCustomSet(importedDeck);
    setSavedSetIds((prev) => ({ ...prev, [set.id]: true }));
    onUpdatePoints(25, 5); // +25 XP, +5 Gems for expanding vocabulary library
    playSound('win', profile.soundEnabled);
    triggerHaptic(30);
    confetti({ particleCount: 30, spread: 50, origin: { y: 0.7 } });

    // Tell server about download
    fetch('/api/community', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'download', setId: set.id }),
    }).catch(() => {});
  };

  // Action: Handle Report Set ("report button that does nothing for now" but gracefully logs and confirms)
  const handleReportSet = async (set: CommunitySet, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setReportModalSet(set);
  };

  const confirmReportSubmission = async () => {
    if (!reportModalSet) return;
    const setId = reportModalSet.id;
    setReportedSetIds((prev) => ({ ...prev, [setId]: true }));
    setReportSuccessMessage('Thank you for helping keep Study Master Community safe and school-appropriate. This report has been flagged for review.');
    playSound('click', profile.soundEnabled);

    try {
      await fetch('/api/community', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'report', setId }),
      });
    } catch {
      // Graceful
    }

    setTimeout(() => {
      setReportModalSet(null);
      setReportSuccessMessage('');
    }, 2000);
  };

  // Action: Publish Custom Set to Community
  const handlePublishToCommunity = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublishError('');

    if (!chosenSetToShare) {
      setPublishError('Please select a custom deck to share.');
      return;
    }

    // 1. Client-side appropriateness check
    const check = checkSetAppropriateness(shareTitle, shareDescription, chosenSetToShare.words);
    if (!check.isAppropriate) {
      setPublishError(
        check.summaryMessage ||
          `Inappropriate language detected (${check.flaggedWords.join(', ')}). All community decks must be clean and school-safe.`
      );
      playSound('wrong', profile.soundEnabled);
      return;
    }

    setIsPublishing(true);

    try {
      const res = await fetch('/api/community', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'publish',
          title: shareTitle,
          description: shareDescription,
          category: chosenSetToShare.category,
          categoryLabel: shareCategoryLabel,
          badgeColor: chosenSetToShare.badgeColor,
          words: chosenSetToShare.words,
          authorId: profile.id,
          authorName: profile.name,
          authorAvatar: profile.avatarId === 'default-student' ? '🎓' : '🌟',
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setPublishError(data.error || 'Failed to publish set. Please verify all words are appropriate.');
        playSound('wrong', profile.soundEnabled);
        return;
      }

      // Success
      setPublishSuccess(true);
      playSound('win', profile.soundEnabled);
      triggerHaptic(40);
      confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
      onUpdatePoints(50, 15); // Bonus reward for contributing to community

      // Refresh community list
      if (data.set) {
        setCommunitySets((prev) => [data.set, ...prev]);
      }

      setTimeout(() => {
        setIsShareModalOpen(false);
        setPublishSuccess(false);
      }, 1500);
    } catch {
      setPublishError('Network error while connecting to community. Please try again.');
    } finally {
      setIsPublishing(false);
    }
  };

  const CATEGORY_CHIPS = [
    { id: 'all', label: 'All Decks' },
    { id: 'Science', label: 'Science & Roots' },
    { id: 'Literature', label: 'Literature' },
    { id: 'sat', label: 'SAT' },
    { id: 'act', label: 'ACT' },
    { id: 'custom', label: 'Custom' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      
      {/* Editorial Community Header (no dark neon banner) */}
      <div className="border-b border-[#e6e3dc] pb-6 flex flex-col md:flex-row items-start md:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-xl">
          <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-zinc-950">
            Community Decks
          </h1>
          <p className="text-sm text-stone-600 leading-relaxed">
            Study lists shared by students and teachers. Every published deck is checked automatically for school-safe language.
          </p>
        </div>

        <button
          onClick={handleOpenShareModal}
          className="px-4 py-2.5 rounded-lg font-semibold text-xs text-white bg-zinc-900 hover:bg-zinc-800 transition-colors flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>Share a deck</span>
        </button>
      </div>

      {/* Active Contributors Strip */}
      {topAuthors.length > 0 && (
        <div className="vm-card rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Contributors
            </h3>
            <span className="font-mono text-[11px] text-stone-400">
              {topAuthors.length} {topAuthors.length === 1 ? 'author' : 'authors'}
            </span>
          </div>

          <div className="flex items-center gap-2.5 overflow-x-auto pb-1 scrollbar-none">
            {topAuthors.map((author) => (
              <button
                key={author.name}
                type="button"
                onClick={() => {
                  playSound('click', profile.soundEnabled);
                  setViewingScholar({
                    id: author.id,
                    name: author.name,
                    avatar: author.avatar,
                  });
                }}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#faf9f6] hover:bg-[#f0ede6] border border-[#e6e3dc] transition-colors cursor-pointer shrink-0"
              >
                <span className="text-lg">{author.avatar}</span>
                <div className="text-left">
                  <div className="text-xs font-semibold text-zinc-900">{author.name}</div>
                  <div className="font-mono text-[10px] text-stone-500">
                    {author.deckCount} {author.deckCount === 1 ? 'deck' : 'decks'}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search, Filter & Sort Bar */}
      <div className="space-y-3.5">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-lg">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search community decks, words, or authors..."
              className="w-full pl-9 pr-4 py-2 rounded-lg border border-[#dedad0] bg-white text-sm text-zinc-900 placeholder:text-stone-400 focus:outline-none focus:border-zinc-900"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-zinc-700 p-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'popular' | 'newest' | 'words')}
              className="px-3 py-2 rounded-lg border border-[#dedad0] bg-white text-xs font-medium text-zinc-800 focus:outline-none focus:border-zinc-900 cursor-pointer"
            >
              <option value="popular">Most liked</option>
              <option value="newest">Newest</option>
              <option value="words">Most words</option>
            </select>

            <button
              onClick={() => {
                setIsLoading(true);
                const params = new URLSearchParams();
                if (searchQuery) params.set('q', searchQuery);
                if (selectedCategory !== 'all') params.set('category', selectedCategory);
                params.set('sort', sortBy);
                fetch(`/api/community?${params.toString()}`)
                  .then((res) => res.json())
                  .then((data) => {
                    if (data.success && Array.isArray(data.sets)) {
                      setCommunitySets(data.sets);
                    }
                  })
                  .finally(() => setIsLoading(false));
              }}
              className="p-2 rounded-lg border border-[#dedad0] bg-white text-stone-600 hover:text-zinc-900 hover:bg-stone-50 transition-colors cursor-pointer"
              title="Refresh decks"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#0088cc]' : ''}`} />
            </button>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {CATEGORY_CHIPS.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => {
                  setSelectedCategory(cat.id);
                  playSound('click', profile.soundEnabled);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isSelected
                    ? 'bg-zinc-900 text-white'
                    : 'bg-white text-stone-600 hover:text-zinc-900 border border-[#e6e3dc]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Community Sets Grid */}
      {isLoading && communitySets.length === 0 ? (
        <div className="py-16 text-center space-y-2">
          <div className="w-6 h-6 mx-auto border-2 border-zinc-900 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-stone-500">Loading community decks...</p>
        </div>
      ) : communitySets.length === 0 ? (
        <div className="p-12 text-center rounded-xl bg-white border border-dashed border-[#d8d4cb] space-y-3">
          <p className="text-sm font-semibold text-zinc-900">
            {searchQuery ? `No decks matching "${searchQuery}"` : 'No community decks shared yet'}
          </p>
          <p className="text-xs text-stone-500 max-w-sm mx-auto">
            {searchQuery
              ? 'Try another search term or clear your filters.'
              : 'Be the first to share a custom study set from your Decks library.'}
          </p>
          {searchQuery ? (
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
              }}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-zinc-800 bg-[#f3f1ec] hover:bg-[#e6e3dc] transition-colors cursor-pointer"
            >
              Clear filters
            </button>
          ) : (
            <button
              onClick={handleOpenShareModal}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Share a deck
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {communitySets.map((deck) => {
            const isLiked = !!likedSetIds[deck.id];
            const isSaved = !!savedSetIds[deck.id];
            const isReported = !!reportedSetIds[deck.id];

            return (
              <div
                key={deck.id}
                onClick={() => setInspectingSet(deck)}
                className="vm-card-interactive group relative flex flex-col justify-between p-5 rounded-xl cursor-pointer"
              >
                <div className="space-y-4">
                  
                  {/* Top Meta Bar */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 border border-sky-200/60 dark:border-sky-800/60">
                      {deck.categoryLabel || 'Community Deck'}
                    </span>

                    <span className="text-xs font-bold text-slate-400 tabular-nums">
                      {deck.words.length} words
                    </span>
                  </div>

                  {/* Title & Description */}
                  <div className="space-y-1.5">
                    <h3 className="text-lg font-black text-slate-900 dark:text-white group-hover:text-sky-500 transition-colors">
                      {deck.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {deck.description}
                    </p>
                  </div>

                  {/* Word Preview Chips */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {deck.words.slice(0, 4).map((w, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-900/80 text-slate-700 dark:text-slate-300 text-[11px] font-bold"
                      >
                        {w.word}
                      </span>
                    ))}
                    {deck.words.length > 4 && (
                      <span className="px-2 py-0.5 rounded-lg bg-slate-50 dark:bg-slate-900/40 text-slate-400 text-[11px] font-medium">
                        +{deck.words.length - 4} more
                      </span>
                    )}
                  </div>

                  {/* Author Attribution (Click to View Profile) */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-700/60">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        playSound('click', profile.soundEnabled);
                        setViewingScholar({
                          id: deck.authorId,
                          name: deck.authorName,
                          avatar: deck.authorAvatar,
                        });
                      }}
                      className="flex items-center gap-2 group/author hover:bg-slate-50 dark:hover:bg-slate-700/50 p-1 -m-1 rounded-xl transition-all cursor-pointer text-left"
                      title={`View ${deck.authorName}'s public scholar profile`}
                    >
                      <span className="text-base group-hover/author:scale-110 transition-transform">{deck.authorAvatar || '🎓'}</span>
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 group-hover/author:text-sky-500 truncate">
                        {deck.authorName}
                      </span>
                      <span className="text-[10px] text-slate-400 group-hover/author:text-sky-400 font-medium">
                        · View Profile
                      </span>
                    </button>
                  </div>
                </div>

                {/* Card Actions Bottom Row */}
                <div className="pt-5 mt-4 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between gap-2">
                  
                  {/* Left: Like & Report Button */}
                  <div className="flex items-center gap-1">
                    {/* Upvote / Like Button */}
                    <button
                      onClick={(e) => handleToggleLike(deck.id, e)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all active:scale-95 ${
                        isLiked
                          ? 'bg-rose-50 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                          : 'bg-slate-50 dark:bg-slate-900/60 text-slate-600 dark:text-slate-400 hover:text-rose-500'
                      }`}
                      title="Like this deck"
                    >
                      <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-rose-500 text-rose-500' : ''}`} />
                      <span className="tabular-nums">{deck.likesCount}</span>
                    </button>

                    {/* Report Button (does nothing for now, but provides safe school-appropriate feedback) */}
                    <button
                      onClick={(e) => handleReportSet(deck, e)}
                      className={`p-2 rounded-xl text-xs transition-colors ${
                        isReported
                          ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/40'
                          : 'text-slate-300 hover:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                      title="Report Set for Moderator Review"
                    >
                      <Flag className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Right: Quick Action Buttons */}
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={(e) => handleSaveToMySets(deck, e)}
                      disabled={isSaved}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 active:scale-95 ${
                        isSaved
                          ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 border border-emerald-300 dark:border-emerald-800'
                          : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-sky-50 hover:text-sky-600 dark:hover:bg-sky-950/60'
                      }`}
                      title={isSaved ? 'Saved to Your Decks' : 'Save to My Decks (+25 XP)'}
                    >
                      {isSaved ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <FolderPlus className="w-3.5 h-3.5" />}
                      <span>{isSaved ? 'Saved' : 'Save'}</span>
                    </button>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        // Import or launch study
                        handleSaveToMySets(deck, e);
                        onLaunchStudy(deck.id);
                      }}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-sky-500 hover:bg-sky-600 active:scale-95 transition-all shadow-xs flex items-center gap-1"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Study</span>
                    </button>
                  </div>

                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 1: SHARE SET TO COMMUNITY (with School-Safe Moderation)      */}
      {/* =================================================================== */}
      {isShareModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-700 shadow-2xl space-y-6">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-2xl bg-sky-50 dark:bg-sky-950/70 text-sky-500">
                  <Share2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-slate-900 dark:text-white">
                    Share Deck to Community
                  </h3>
                  <p className="text-xs text-slate-500">
                    Publish your custom vocabulary deck for other students to study
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsShareModalOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-xl"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePublishToCommunity} className="space-y-4">
              
              {/* Select Custom Set */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Select Custom Deck to Share *
                </label>
                <select
                  value={selectedCustomSetId}
                  onChange={(e) => handleSelectSetToShare(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {customSets.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} ({s.words.length} words)
                    </option>
                  ))}
                </select>
              </div>

              {/* Deck Title */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Community Set Title *
                  </label>
                  <span className="text-[10px] text-slate-400 font-medium">
                    {shareTitle.length}/60 chars
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={60}
                  value={shareTitle}
                  onChange={(e) => setShareTitle(e.target.value)}
                  placeholder="e.g. 8th Grade Hard Synonyms & Roots"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-sky-500"
                  required
                />
              </div>

              {/* Deck Description */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Description *
                </label>
                <textarea
                  rows={2}
                  maxLength={180}
                  value={shareDescription}
                  onChange={(e) => setShareDescription(e.target.value)}
                  placeholder="Tell other students what this deck covers and why it's helpful..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-sky-500 resize-none"
                  required
                />
              </div>

              {/* Category Label */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Category Tag
                </label>
                <select
                  value={shareCategoryLabel}
                  onChange={(e) => setShareCategoryLabel(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="Custom Deck">Custom Deck</option>
                  <option value="Science & Roots">Science & Roots</option>
                  <option value="Literature & Drama">Literature & Drama</option>
                  <option value="AP English & SAT">AP English & SAT</option>
                  <option value="ACT / SAT Prep">ACT / SAT Prep</option>
                  <option value="Middle School Vocab">Middle School Vocab</option>
                  <option value="Elementary & Primary">Elementary & Primary</option>
                </select>
              </div>

              {/* Words In Deck Summary */}
              {chosenSetToShare && (
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-1.5">
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Words in this deck ({chosenSetToShare.words.length}):
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {chosenSetToShare.words.map((w) => w.word).join(', ')}
                  </div>
                </div>
              )}

              {/* Live Moderation Status Banner */}
              <div className="pt-1">
                {liveModeration.isAppropriate ? (
                  <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-start gap-2.5">
                    <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                    <div className="text-xs text-emerald-800 dark:text-emerald-200">
                      <p className="font-bold">School-Safe Verified ✨</p>
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                        All words, synonyms, and definitions meet Study Master Community safety guidelines.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 flex items-start gap-2.5">
                    <ShieldAlert className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                    <div className="text-xs text-rose-800 dark:text-rose-200">
                      <p className="font-bold">Content Moderation Issue Detected</p>
                      <p className="text-[11px] text-rose-700 dark:text-rose-300">
                        {liveModeration.summaryMessage || 'Contains prohibited or inappropriate words. Please revise words before sharing.'}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {publishError && (
                <p className="text-xs font-bold text-rose-500 bg-rose-50 dark:bg-rose-950/50 p-2.5 rounded-xl border border-rose-200">
                  {publishError}
                </p>
              )}

              {publishSuccess && (
                <p className="text-xs font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 p-2.5 rounded-xl border border-emerald-200 flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  <span>Deck published successfully to Study Master Community! (+50 XP)</span>
                </p>
              )}

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setIsShareModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={!liveModeration.isAppropriate || isPublishing || publishSuccess}
                  className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-sky-500 hover:bg-sky-600 disabled:opacity-50 transition-all shadow-md shadow-sky-500/25 active:scale-95 cursor-pointer flex items-center gap-1.5"
                >
                  {isPublishing ? (
                    <span>Verifying & Posting...</span>
                  ) : (
                    <>
                      <Share2 className="w-4 h-4" />
                      <span>Post to Community 🌐</span>
                    </>
                  )}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 2: INSPECT COMMUNITY DECK FULL DETAILS                       */}
      {/* =================================================================== */}
      {inspectingSet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-700 shadow-2xl space-y-6">
            
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-700">
              <div className="space-y-1">
                <span className="px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300">
                  {inspectingSet.categoryLabel}
                </span>
                <h2 className="text-2xl font-black text-slate-900 dark:text-white">
                  {inspectingSet.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                  <span>Created by</span>
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click', profile.soundEnabled);
                      setViewingScholar({
                        id: inspectingSet.authorId,
                        name: inspectingSet.authorName,
                        avatar: inspectingSet.authorAvatar,
                      });
                    }}
                    className="inline-flex items-center gap-1 font-bold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                    title={`View ${inspectingSet.authorName}'s public scholar profile`}
                  >
                    <span>{inspectingSet.authorAvatar}</span>
                    <span>{inspectingSet.authorName}</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-sky-100 dark:bg-sky-950 font-bold">Scholar Profile 👤</span>
                  </button>
                  <span>· {inspectingSet.words.length} vocabulary words</span>
                </p>
              </div>

              <button
                onClick={() => setInspectingSet(null)}
                className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-xl"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
              {inspectingSet.description}
            </p>

            {/* Words List */}
            <div className="space-y-3">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Vocabulary Words ({inspectingSet.words.length})
              </div>

              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {inspectingSet.words.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/80 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-400">#{idx + 1}</span>
                        <h4 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
                          {item.word}
                        </h4>
                        <span className="text-xs text-slate-500 italic">({item.partOfSpeech})</span>
                      </div>

                      <button
                        onClick={() => speakWord(item.word)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-sky-50 transition-colors"
                        title="Pronounce"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      <strong>Definition:</strong> &quot;{item.definition}&quot;
                    </p>

                    <div className="text-xs text-sky-700 dark:text-sky-400 font-semibold">
                      <strong>Synonyms:</strong> {item.synonyms.join(', ')}
                    </div>

                    {item.example && (
                      <p className="text-[11px] italic text-slate-500 border-t border-slate-200/60 dark:border-slate-800 pt-1.5">
                        &quot;{item.example}&quot;
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Modal Bottom Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-700">
              
              {/* Report Button ("does nothing for now" but opens clean confirmation) */}
              <button
                onClick={() => handleReportSet(inspectingSet)}
                className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-rose-500 transition-colors font-medium cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{reportedSetIds[inspectingSet.id] ? 'Reported for Review' : 'Report Set'}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleSaveToMySets(inspectingSet)}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 transition-all flex items-center gap-1.5"
                >
                  <BookmarkPlus className="w-4 h-4 text-sky-500" />
                  <span>{savedSetIds[inspectingSet.id] ? 'Saved to Decks' : 'Save to My Decks'}</span>
                </button>

                <button
                  onClick={() => {
                    handleSaveToMySets(inspectingSet);
                    onLaunchStudy(inspectingSet.id);
                    setInspectingSet(null);
                  }}
                  className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-sky-500 hover:bg-sky-600 transition-all shadow-md shadow-sky-500/25 flex items-center gap-1.5 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Study This Deck</span>
                </button>
              </div>

            </div>

          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 3: REPORT SET CONFIRMATION MODAL ("does nothing for now")     */}
      {/* =================================================================== */}
      {reportModalSet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-2xl space-y-4">
            
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-700">
              <div className="flex items-center gap-2 text-rose-500 font-bold text-sm">
                <AlertTriangle className="w-5 h-5" />
                <span>Report Deck</span>
              </div>
              <button onClick={() => setReportModalSet(null)} className="text-slate-400 hover:text-slate-600 p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Are you sure you want to flag <strong>&quot;{reportModalSet.title}&quot;</strong> for inappropriate or incorrect content?
              </p>
              <p className="text-[11px] text-slate-500">
                Study Master is committed to maintaining a clean, school-safe environment for all students.
              </p>
            </div>

            {reportSuccessMessage ? (
              <p className="text-xs font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950 p-2.5 rounded-xl border border-emerald-200">
                {reportSuccessMessage}
              </p>
            ) : (
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReportModalSet(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmReportSubmission}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-rose-500 hover:bg-rose-600 transition-colors shadow-sm cursor-pointer"
                >
                  Submit Report
                </button>
              </div>
            )}

          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 4: PUBLIC SCHOLAR PROFILE MODAL                               */}
      {/* =================================================================== */}
      {viewingScholar && (
        <PublicProfileModal
          user={viewingScholar}
          currentUser={profile}
          communitySets={communitySets}
          onClose={() => setViewingScholar(null)}
          onLaunchStudy={(setId) => {
            setViewingScholar(null);
            onLaunchStudy(setId);
          }}
          onSaveCustomSet={onSaveCustomSet}
        />
      )}

    </div>
  );
};
