import { CommunitySet, TestCategory, VocabWord } from '../types';
import { checkSetAppropriateness } from '../moderation';

// In-memory global store to survive warm invocations.
// Starts empty with zero mock users or seeded decks.
interface GlobalCommunityStore {
  communitySets: CommunitySet[];
  reports: Array<{ setId: string; reportedAt: number }>;
}

const globalForCommunity = globalThis as unknown as {
  __vocabCommunityStore?: GlobalCommunityStore;
};

if (!globalForCommunity.__vocabCommunityStore) {
  globalForCommunity.__vocabCommunityStore = {
    communitySets: [],
    reports: [],
  };
}

const store = globalForCommunity.__vocabCommunityStore;

/**
 * Retrieves community sets with optional search, category filter, and sorting
 */
export function getCommunitySets(
  searchQuery = '',
  categoryFilter = 'all',
  sortBy: 'popular' | 'newest' | 'words' = 'popular'
): CommunitySet[] {
  let list = [...store.communitySets];

  // Category filter
  if (categoryFilter && categoryFilter !== 'all') {
    list = list.filter(
      (set) =>
        set.category === categoryFilter ||
        set.categoryLabel.toLowerCase().includes(categoryFilter.toLowerCase())
    );
  }

  // Search filter (searches title, description, words, author)
  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase().trim();
    list = list.filter((set) => {
      const matchTitle = set.title.toLowerCase().includes(q);
      const matchDesc = set.description.toLowerCase().includes(q);
      const matchAuthor = set.authorName.toLowerCase().includes(q);
      const matchWords = set.words.some(
        (w) =>
          w.word.toLowerCase().includes(q) ||
          w.synonyms.some((s) => s.toLowerCase().includes(q))
      );
      return matchTitle || matchDesc || matchAuthor || matchWords;
    });
  }

  // Sorting
  if (sortBy === 'popular') {
    list.sort((a, b) => b.likesCount - a.likesCount);
  } else if (sortBy === 'newest') {
    list.sort((a, b) => b.createdAt - a.createdAt);
  } else if (sortBy === 'words') {
    list.sort((a, b) => b.words.length - a.words.length);
  }

  return list;
}

/**
 * Publishes a new set to the community after running strict appropriateness checks
 */
export function publishCommunitySet(data: {
  title: string;
  description: string;
  category: TestCategory;
  categoryLabel?: string;
  badgeColor?: 'cyan' | 'red' | 'indigo' | 'emerald' | 'amber';
  words: VocabWord[];
  authorId: string;
  authorName: string;
  authorAvatar?: string;
}): { success: boolean; set?: CommunitySet; error?: string; flaggedWords?: string[] } {
  // 1. Rigorous content moderation check
  const moderation = checkSetAppropriateness(data.title, data.description, data.words);
  if (!moderation.isAppropriate) {
    return {
      success: false,
      error: moderation.summaryMessage || 'Prohibited or inappropriate language detected.',
      flaggedWords: moderation.flaggedWords,
    };
  }

  // 2. Build new CommunitySet record
  const newSet: CommunitySet = {
    id: `comm_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    title: data.title.trim(),
    description: data.description.trim(),
    category: data.category || 'custom',
    categoryLabel: data.categoryLabel || 'Custom Deck',
    badgeColor: data.badgeColor || 'emerald',
    words: data.words,
    authorId: data.authorId || 'anon',
    authorName: data.authorName || 'Scholar',
    authorAvatar: data.authorAvatar || '🎓',
    createdAt: Date.now(),
    likesCount: 0,
    downloadsCount: 0,
    reportCount: 0,
  };

  store.communitySets.unshift(newSet);

  return {
    success: true,
    set: newSet,
  };
}

/**
 * Toggles a like on a community set
 */
export function toggleLikeCommunitySet(setId: string, increment = true): number {
  const target = store.communitySets.find((s) => s.id === setId);
  if (!target) return 0;
  target.likesCount = Math.max(0, target.likesCount + (increment ? 1 : -1));
  return target.likesCount;
}

/**
 * Increments the download/study counter for a community set
 */
export function incrementDownloads(setId: string): number {
  const target = store.communitySets.find((s) => s.id === setId);
  if (!target) return 0;
  target.downloadsCount += 1;
  return target.downloadsCount;
}

/**
 * Records a user report for a deck
 */
export function reportCommunitySet(setId: string): { success: boolean; message: string } {
  const target = store.communitySets.find((s) => s.id === setId);
  if (target) {
    target.reportCount = (target.reportCount || 0) + 1;
  }
  store.reports.push({ setId, reportedAt: Date.now() });

  return {
    success: true,
    message: 'Report received. Thank you for keeping Study Master Community safe.',
  };
}
