export type TestCategory = 
  | 'isee-primary'
  | 'isee-lower'
  | 'isee-middle'
  | 'isee-upper'
  | 'sat'
  | 'act'
  | 'gre'
  | 'custom';

export interface VocabWord {
  id: string;
  word: string;
  synonyms: string[];
  definition: string;
  partOfSpeech: string;
  example: string;
  antonyms?: string[];
}

export interface VocabSet {
  id: string;
  title: string;
  subtitle: string;
  category: TestCategory;
  categoryLabel: string;
  description: string;
  badgeColor: 'cyan' | 'red' | 'indigo' | 'emerald' | 'amber';
  isCustom?: boolean;
  createdAt?: number;
  words: VocabWord[];
}

export interface CommunitySet {
  id: string;
  title: string;
  description: string;
  category: TestCategory;
  categoryLabel: string;
  badgeColor: 'cyan' | 'red' | 'indigo' | 'emerald' | 'amber';
  words: VocabWord[];
  authorId: string;
  authorName: string;
  authorAvatar: string;
  createdAt: number;
  likesCount: number;
  downloadsCount: number;
  reportCount?: number;
}

export interface FriendEntry {
  id: string;
  friendCode: string;
  name: string;
  avatarId: string;
  avatarEmoji?: string;
  title?: string;
  level?: number;
  points?: number;
  streakDays?: number;
  wordsMasteredCount?: number;
  addedAt: number;
  cheered?: boolean;
  lastCheerAt?: number;
  highScores?: {
    synonymPop?: number;
    tileMatchBestTime?: number;
    timedBlitz?: number;
    showdown?: number;
  };
}

export interface FriendInvitePayload {
  id: string;
  friendCode: string;
  name: string;
  avatarId: string;
  avatarEmoji: string;
  title: string;
  level: number;
  points: number;
  streakDays: number;
  wordsMasteredCount: number;
  highScores?: {
    synonymPop?: number;
    tileMatchBestTime?: number;
    timedBlitz?: number;
    showdown?: number;
  };
}

export type WordPriority = 'high' | 'priority' | 'regular' | 'low' | 'hidden';

export interface WordProgress {
  correctCount: number;
  wrongCount: number;
  streak: number;
  stage: number; // 0 = New, 1 = Learning, 2 = Familiar, 3 = Proficient, 4 = Mastered
  lastReviewedAt: number; // ms epoch
  nextReviewAt: number; // ms epoch
  firstCorrectAt?: number; // ms epoch (tracks mastery over time)
  masteredAt?: number; // ms epoch
}

export interface WordbankEntry {
  word: VocabWord;
  priority: WordPriority;
  addedAt: number;
  sourceSetTitle?: string;
}

export interface UserProfile {
  id: string;
  friendCode?: string;
  name: string;
  avatarId: string;
  title: string;
  points: number; // XP
  gems: number;   // In-app currency for shop
  level: number;
  streakDays: number;
  lastStudyDate: string; // YYYY-MM-DD
  bestStreakDays?: number;
  lastClaimedStreakWeek?: number; // Latest 7-day week streak reward claimed
  streakHistory?: string[]; // Log of active study dates YYYY-MM-DD
  wordsMastered: string[]; // Word IDs that reached mastery (Stage 4)
  wordsNeedReview: string[]; // Word IDs
  wordMasteryLevels?: Record<string, number>; // wordId -> mastery stage (0..4)
  wordProgress?: Record<string, WordProgress>; // Spaced repetition tracking over time
  wordPriorities?: Record<string, WordPriority>; // Priority tier per wordId
  wordbankIds?: string[]; // Word IDs added to the user's Wordbank
  customWordbankWords?: VocabWord[]; // Custom words created directly in the user's Wordbank
  highScores: {
    synonymPop: number;
    tileMatchBestTime: number; // seconds
    timedBlitz: number;
    showdown: number;
  };
  unlockedAvatars: string[];
  unlockedTitles: string[];
  activeTheme: string;
  soundEnabled: boolean;
  piggyBankEnabled?: boolean;
  piggyBankCents?: number; // Stored in integer cents to avoid floating-point drift
}

export interface AvatarItem {
  id: string;
  name: string;
  emoji: string;
  price: number;
  description: string;
  minLevel?: number;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
}

export interface TitleItem {
  id: string;
  title: string;
  price: number;
  description: string;
  minPoints?: number;
}
