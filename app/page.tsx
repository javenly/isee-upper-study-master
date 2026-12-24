'use client';

import React, { useState, useEffect, useCallback } from 'react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { Navbar, AppTab } from '@/components/Navbar';
import { BottomNav } from '@/components/BottomNav';
import { StudyMasterView } from '@/components/StudyMasterView';
import { TimedBlitzView } from '@/components/TimedBlitzView';
import { DailySetView } from '@/components/DailySetView';
import { GamesHubView } from '@/components/GamesHubView';
import { SetsManagerView } from '@/components/SetsManagerView';
import { ShopView } from '@/components/ShopView';
import { ProfileView } from '@/components/ProfileView';
import { StreakModal } from '@/components/StreakModal';
import { WordbankView } from '@/components/WordbankView';
import { NewsPostItem } from '@/components/NewsView';
import { NewsSidebar } from '@/components/NewsSidebar';
import { AuthModal } from '@/components/AuthModal';
import { WelcomeTutorialModal } from '@/components/WelcomeTutorialModal';
// NOTE: Online Play (LiveModeView), Community (CommunityView), and Friends (FriendsView)
// are intentionally archived and inaccessible from the UI.

import {
  UserProfile,
  VocabSet,
  VocabWord,
  FriendEntry,
  WordPriority,
} from '@/lib/types';
import {
  loadProfile,
  saveProfile,
  addPoints,
  markWordStatus,
  addWordsToWordbank,
  addCustomWordToWordbank,
  removeWordFromWordbank,
  setWordPriority,
  recordHighScore,
  loadCustomSets,
  saveCustomSet,
  deleteCustomSet,
  DEFAULT_PROFILE,
} from '@/lib/storage';
import { loadFriends, addFriend, decodeFriendInvite, generateFriendCode } from '@/lib/friends';
import { getSupabaseClient, getDisplayNameFromUser, isSupabaseConfigured, signOutAccount } from '@/lib/supabase';
import { getWordbankWords, getWordPriority } from '@/lib/wordbank';
import { PREMADE_SETS } from '@/lib/premade-sets';
import { APP_CONFIG } from '@/lib/app-config';

const SEEN_NEWS_KEY = 'isee_upper_sm_seen_news_v1';
const TUTORIAL_DONE_KEY = 'isee_upper_sm_tutorial_done_v1';

function loadSeenNewsIds(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(SEEN_NEWS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveSeenNewsIds(ids: Record<string, boolean>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SEEN_NEWS_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors
  }
}

export default function Home() {
  const [activeTab, setActiveTab] = useState<AppTab>('study');

  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [customSets, setCustomSets] = useState<VocabSet[]>([]);
  const [allSets, setAllSets] = useState<VocabSet[]>(PREMADE_SETS);
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [inviteBanner, setInviteBanner] = useState<string | null>(null);

  const [authUser, setAuthUser] = useState<SupabaseUser | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);

  // News sidebar state
  const [isNewsSidebarOpen, setIsNewsSidebarOpen] = useState(false);
  const [newsPosts, setNewsPosts] = useState<NewsPostItem[]>([]);
  const [newsLoading, setNewsLoading] = useState(false);
  const [newsError, setNewsError] = useState<string | null>(null);
  const [newsConfigured, setNewsConfigured] = useState(isSupabaseConfigured);
  const [seenNewsIds, setSeenNewsIds] = useState<Record<string, boolean>>({});

  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const [activeTimedSet, setActiveTimedSet] = useState<VocabSet | null>(null);
  const [isDailyActive, setIsDailyActive] = useState(false);
  const [isStreakModalOpen, setIsStreakModalOpen] = useState(false);
  const [autoStartWordbankKey, setAutoStartWordbankKey] = useState(0);
  const [pendingGameLaunch, setPendingGameLaunch] = useState<{
    game: 'pop' | 'tiles' | 'detective' | 'showdown';
    setId: string;
    key: number;
  } | null>(null);

  // Build synthetic Wordbank VocabSet ALWAYS placed FIRST in Games & Timed Blitz dropdowns
  const wordbankSet: VocabSet = React.useMemo(() => {
    const bankWords = getWordbankWords(profile, allSets);
    const activeWords = bankWords.filter((w) => getWordPriority(profile, w.id) !== 'hidden');
    const finalWords = activeWords.length > 0 ? activeWords : bankWords;
    return {
      id: 'wordbank',
      title:
        finalWords.length > 0
          ? `Your Wordbank (${finalWords.length} words)`
          : 'Your Wordbank (empty — add words first)',
      subtitle: `${finalWords.length} active study words`,
      category: 'custom',
      categoryLabel: 'Wordbank',
      description: 'Words you added to your Wordbank (hidden mastered words excluded).',
      badgeColor: 'cyan',
      isCustom: true,
      words: finalWords,
    };
  }, [profile, allSets]);

  const gamesSets = React.useMemo(() => [wordbankSet, ...allSets], [wordbankSet, allSets]);

  const syncAuthUserToProfile = useCallback((user: SupabaseUser) => {
    const displayName = getDisplayNameFromUser(user);
    setProfile((prev) => {
      const updated: UserProfile = {
        ...prev,
        id: user.id,
        name: displayName,
        friendCode: prev.friendCode || generateFriendCode(user.id),
      };
      saveProfile(updated);
      return updated;
    });
  }, []);

  const fetchNewsPosts = useCallback(async (autoOpenIfNew = false) => {
    setNewsLoading(true);
    setNewsError(null);

    try {
      const supabase = getSupabaseClient();
      let loadedPosts: NewsPostItem[] = [];
      let isConfigured = false;

      if (supabase) {
        isConfigured = true;
        const { data, error } = await supabase
          .from('vocab_news_posts')
          .select('id, title, body, category, author_name, is_pinned, published_at')
          .eq('is_published', true)
          .order('is_pinned', { ascending: false })
          .order('published_at', { ascending: false })
          .limit(50);

        if (error) {
          setNewsError(error.message);
          setNewsConfigured(true);
          setNewsLoading(false);
          return;
        }
        loadedPosts = (data || []) as NewsPostItem[];
      } else {
        const res = await fetch('/api/news');
        const json = await res.json();
        isConfigured = Boolean(json.configured);
        if (!json.success && json.error) {
          setNewsError(json.error);
        }
        loadedPosts = Array.isArray(json.posts) ? json.posts : [];
      }

      setNewsConfigured(isConfigured);
      setNewsPosts(loadedPosts);

      if (autoOpenIfNew && loadedPosts.length > 0) {
        const currentSeen = loadSeenNewsIds();
        const hasUnread = loadedPosts.some((p) => !currentSeen[p.id]);
        const hasSeenTutorial =
          typeof window !== 'undefined' && localStorage.getItem(TUTORIAL_DONE_KEY) === 'true';
        if (hasUnread && hasSeenTutorial) {
          setIsNewsSidebarOpen(true);
        }
      }
    } catch (err: unknown) {
      setNewsError(err instanceof Error ? err.message : 'Could not load news.');
    } finally {
      setNewsLoading(false);
    }
  }, []);

  const handleCloseNewsSidebar = useCallback(() => {
    setIsNewsSidebarOpen(false);
    if (newsPosts.length > 0) {
      const nextSeen: Record<string, boolean> = { ...loadSeenNewsIds() };
      newsPosts.forEach((p) => {
        nextSeen[p.id] = true;
      });
      saveSeenNewsIds(nextSeen);
      setSeenNewsIds(nextSeen);
    }
  }, [newsPosts]);

  const unreadNewsCount = newsPosts.filter((p) => !seenNewsIds[p.id]).length;

  // Hydrate stored data once on client & detect ?addFriend= invite link
  useEffect(() => {
    let prof = loadProfile();
    const custom = loadCustomSets();

    // Auto-populate all words into Wordbank for single-test apps (ISEE Upper/Lower/Middle/Upper).
    // College Prep keeps autoLoadWordbank=false so students choose between SAT and ACT decks.
    if (APP_CONFIG.autoLoadWordbank) {
      const existingIds = new Set(prof.wordbankIds || []);
      const missingIds: string[] = [];
      PREMADE_SETS.forEach((s) => {
        s.words.forEach((w) => {
          if (!existingIds.has(w.id)) {
            missingIds.push(w.id);
          }
        });
      });
      if (missingIds.length > 0) {
        prof = addWordsToWordbank(missingIds, 'regular');
      }
    }
    const loadedFriends = loadFriends();
    const initialSeen = loadSeenNewsIds();
    const tutorialDone =
      typeof window !== 'undefined' && localStorage.getItem(TUTORIAL_DONE_KEY) === 'true';

    let nextFriends = loadedFriends;
    let bannerMsg: string | null = null;

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const token = params.get('addFriend');
      if (token) {
        const decoded = decodeFriendInvite(token);
        if (decoded && decoded.id !== prof.id) {
          const res = addFriend({
            id: decoded.id,
            friendCode: decoded.friendCode,
            name: decoded.name,
            avatarId: decoded.avatarId,
            avatarEmoji: decoded.avatarEmoji,
            title: decoded.title,
            level: decoded.level,
            points: decoded.points,
            streakDays: decoded.streakDays,
            wordsMasteredCount: decoded.wordsMasteredCount,
            highScores: decoded.highScores,
          });
          nextFriends = res.friends;
          bannerMsg = res.added
            ? `Added ${decoded.name} (${decoded.friendCode}) to your friends.`
            : `${decoded.name} is already on your friends list.`;
        }
        const cleanUrl = window.location.origin + window.location.pathname;
        window.history.replaceState({}, '', cleanUrl);
      }
    }

    requestAnimationFrame(() => {
      setProfile(prof);
      setCustomSets(custom);
      setAllSets([...PREMADE_SETS, ...custom]);
      setFriends(nextFriends);
      setSeenNewsIds(initialSeen);
      if (!tutorialDone) {
        setIsTutorialOpen(true);
      }
      if (bannerMsg) {
        setInviteBanner(bannerMsg);
      }
    });

    // Check for new news posts and auto-open sidebar if any are unseen
    fetchNewsPosts(true);

    // Listen to Supabase Auth session (GitHub OAuth + Username sign-in)
    const supabase = getSupabaseClient();
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        setAuthUser(data.session.user);
        syncAuthUserToProfile(data.session.user);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user ?? null;
      setAuthUser(user);
      if (user) {
        syncAuthUserToProfile(user);
      }
    });

    // Subscribe to live new news posts so the sidebar pops up automatically
    const newsChannel = supabase
      .channel('vocab_news_inserts')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'vocab_news_posts' },
        () => {
          fetchNewsPosts(true);
        }
      )
      .subscribe();

    return () => {
      listener.subscription.unsubscribe();
      supabase.removeChannel(newsChannel);
    };
  }, [syncAuthUserToProfile, fetchNewsPosts]);

  // Dev console helper: run `retakeTutorial()` (or `resetTutorial()`) in DevTools to replay onboarding
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const w = window as unknown as {
      retakeTutorial?: () => void;
      resetTutorial?: () => void;
    };
    const trigger = () => {
      localStorage.removeItem(TUTORIAL_DONE_KEY);
      setIsTutorialOpen(true);
    };
    w.retakeTutorial = trigger;
    w.resetTutorial = trigger;
    return () => {
      delete w.retakeTutorial;
      delete w.resetTutorial;
    };
  }, []);

  const handleCloseTutorial = () => {
    setIsTutorialOpen(false);
    if (typeof window !== 'undefined') {
      localStorage.setItem(TUTORIAL_DONE_KEY, 'true');
    }
  };

  const handleUpdatePoints = (xp: number, gems = 0) => {
    const updated = addPoints(xp, gems);
    setProfile(updated);
  };

  const handleMarkWord = (wordId: string, status: 'mastered' | 'review') => {
    const updated = markWordStatus(wordId, status);
    setProfile(updated);
  };

  const handleAddWordsToWordbank = (wordIds: string[], priority: WordPriority = 'regular') => {
    const updated = addWordsToWordbank(wordIds, priority);
    setProfile(updated);
  };

  const handleRemoveWordFromWordbank = (wordId: string) => {
    const updated = removeWordFromWordbank(wordId);
    setProfile(updated);
  };

  const handleAddCustomWordToWordbank = (
    word: Omit<VocabWord, 'id'>,
    priority: WordPriority
  ) => {
    const updated = addCustomWordToWordbank(word, priority);
    setProfile(updated);
  };

  const handleSetWordPriority = (wordId: string, priority: WordPriority) => {
    const updated = setWordPriority(wordId, priority);
    setProfile(updated);
  };

  const handleRecordHighScore = (game: keyof UserProfile['highScores'], score: number) => {
    const updated = recordHighScore(game, score);
    setProfile(updated);
  };

  const handleSaveCustomSet = (set: VocabSet) => {
    const updatedCustom = saveCustomSet(set);
    setCustomSets(updatedCustom);
    setAllSets([...PREMADE_SETS, ...updatedCustom]);
  };

  const handleDeleteCustomSet = (setId: string) => {
    const updatedCustom = deleteCustomSet(setId);
    setCustomSets(updatedCustom);
    setAllSets([...PREMADE_SETS, ...updatedCustom]);
  };

  const handleUpdateProfile = (updated: UserProfile) => {
    setProfile(updated);
    saveProfile(updated);
  };

  const handleResetProgress = () => {
    saveProfile(DEFAULT_PROFILE);
    setProfile(DEFAULT_PROFILE);
  };

  const handleDeleteAccount = async () => {
    try {
      await signOutAccount();
    } catch {
      // Ignore sign-out errors if offline
    }
    setAuthUser(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem(`${APP_CONFIG.storagePrefix}profile_v2`);
      localStorage.removeItem(`${APP_CONFIG.storagePrefix}custom_sets_v1`);
      localStorage.removeItem(`${APP_CONFIG.storagePrefix}friends_v1`);
      localStorage.removeItem(`${APP_CONFIG.storagePrefix}seen_news_v1`);
    }
    setCustomSets([]);
    setAllSets([...PREMADE_SETS]);
    setFriends([]);
    const fresh = loadProfile();
    setProfile(fresh);
  };

  const handleToggleSound = () => {
    const nextSound = !profile.soundEnabled;
    const updated = { ...profile, soundEnabled: nextSound };
    handleUpdateProfile(updated);
  };

  const handleLaunchTimedBlitz = (_set?: VocabSet) => {
    setActiveTimedSet(wordbankSet);
    setIsDailyActive(false);
  };

  const handleLaunchDailySet = () => {
    setIsDailyActive(true);
    setActiveTimedSet(null);
  };

  if (!mounted) {
    return (
      <div className="min-h-screen bg-[#faf9f6] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-6 h-6 rounded-full border-2 border-zinc-900 border-t-transparent animate-spin" />
          <span className="text-xs font-medium text-stone-500">Loading {APP_CONFIG.appName}...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#faf9f6] text-zinc-900 pb-20 md:pb-10 selection:bg-[#0088cc]/15 selection:text-zinc-900">
      <Navbar
        activeTab={activeTab}
        setActiveTab={(tab) => {
          setActiveTimedSet(null);
          setIsDailyActive(false);
          setActiveTab(tab);
        }}
        profile={profile}
        onToggleSound={handleToggleSound}
        onOpenStreakModal={() => setIsStreakModalOpen(true)}
        isSignedIn={Boolean(authUser)}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        unreadNewsCount={unreadNewsCount}
        onOpenNewsSidebar={() => {
          setIsNewsSidebarOpen(true);
          fetchNewsPosts(false);
        }}
      />

      {inviteBanner && (
        <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4">
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm">
            <span>{inviteBanner}</span>
            <button
              type="button"
              onClick={() => setInviteBanner(null)}
              className="text-slate-600 font-semibold text-xs hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeTimedSet ? (
          <TimedBlitzView
            initialSet={activeTimedSet}
            allSets={gamesSets}
            profile={profile}
            onUpdatePoints={handleUpdatePoints}
            onRecordHighScore={(score) => handleRecordHighScore('timedBlitz', score)}
            onBack={() => setActiveTimedSet(null)}
          />
        ) : isDailyActive ? (
          <DailySetView
            allSets={allSets}
            profile={profile}
            onUpdatePoints={handleUpdatePoints}
            onBack={() => setIsDailyActive(false)}
            onOpenStreakModal={() => setIsStreakModalOpen(true)}
          />
        ) : (
          <>
            {activeTab === 'study' && (
              <StudyMasterView
                allSets={allSets}
                profile={profile}
                onUpdatePoints={handleUpdatePoints}
                onMarkWord={handleMarkWord}
                onStartTimedBlitz={handleLaunchTimedBlitz}
                onStartDailySet={handleLaunchDailySet}
                onOpenStreakModal={() => setIsStreakModalOpen(true)}
                onAddWordsToWordbank={handleAddWordsToWordbank}
                onSetWordPriority={handleSetWordPriority}
                onOpenWordbank={() => setActiveTab('wordbank')}
                onLaunchGameMode={(game, setId) => {
                  setPendingGameLaunch({ game, setId, key: Date.now() });
                  setActiveTab('games');
                }}
                autoStartWordbankKey={autoStartWordbankKey}
              />
            )}

            {activeTab === 'wordbank' && (
              <WordbankView
                profile={profile}
                allSets={allSets}
                onSetPriority={handleSetWordPriority}
                onRemoveWord={handleRemoveWordFromWordbank}
                onAddCustomWord={handleAddCustomWordToWordbank}
                onStartStudyWordbank={() => {
                  setAutoStartWordbankKey((k) => k + 1);
                  setActiveTab('study');
                }}
                onGoToDecks={() => setActiveTab('sets')}
              />
            )}

            {activeTab === 'games' && (
              <GamesHubView
                key={pendingGameLaunch?.key ?? 'games-default'}
                allSets={gamesSets}
                profile={profile}
                initialGame={pendingGameLaunch?.game ?? null}
                initialSetId={pendingGameLaunch?.setId}
                onUpdatePoints={handleUpdatePoints}
                onRecordHighScore={handleRecordHighScore}
              />
            )}

            {APP_CONFIG.showDecksTab && activeTab === 'sets' && (
              <SetsManagerView
                allSets={allSets}
                customSets={customSets}
                profile={profile}
                onSaveCustomSet={handleSaveCustomSet}
                onDeleteCustomSet={handleDeleteCustomSet}
                onLaunchStudy={() => {
                  setActiveTab('study');
                }}
                onLaunchTimed={handleLaunchTimedBlitz}
                onAddWordsToWordbank={handleAddWordsToWordbank}
              />
            )}

            {activeTab === 'shop' && (
              <ShopView
                profile={profile}
                onUpdateProfile={handleUpdateProfile}
              />
            )}

            {activeTab === 'profile' && (
              <ProfileView
                profile={profile}
                allSets={allSets}
                onUpdateProfile={handleUpdateProfile}
                onResetProgress={handleResetProgress}
                onDeleteAccount={handleDeleteAccount}
                onOpenStreakModal={() => setIsStreakModalOpen(true)}
                onReplayTutorial={() => setIsTutorialOpen(true)}
              />
            )}
          </>
        )}
      </main>

      <WelcomeTutorialModal
        key={isTutorialOpen ? 'tutorial-open' : 'tutorial-closed'}
        isOpen={isTutorialOpen}
        onComplete={handleCloseTutorial}
        onSkip={handleCloseTutorial}
      />

      <NewsSidebar
        isOpen={isNewsSidebarOpen}
        onClose={handleCloseNewsSidebar}
        posts={newsPosts}
        loading={newsLoading}
        error={newsError}
        configured={newsConfigured}
        onRefresh={() => fetchNewsPosts(false)}
        lastSeenIds={seenNewsIds}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        authUser={authUser}
        onAuthSuccess={(user) => {
          setAuthUser(user);
          syncAuthUserToProfile(user);
        }}
        onSignOut={() => {
          setAuthUser(null);
        }}
      />

      <StreakModal
        isOpen={isStreakModalOpen}
        onClose={() => setIsStreakModalOpen(false)}
        profile={profile}
        onUpdateProfile={handleUpdateProfile}
      />

      <BottomNav
        activeTab={activeTab}
        setActiveTab={(tab) => {
          setActiveTimedSet(null);
          setIsDailyActive(false);
          setActiveTab(tab);
        }}
        soundEnabled={profile.soundEnabled}
      />

      <footer className="hidden md:block border-t border-[#e6e3dc] py-5 text-xs text-stone-500 bg-[#faf9f6]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <p>© {new Date().getFullYear()} {APP_CONFIG.appName} · Javenly Innovations</p>
          <div className="flex items-center gap-3">
            <span>{APP_CONFIG.tagline}</span>
            <span aria-hidden="true">·</span>
            <span>No chat or messaging</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
