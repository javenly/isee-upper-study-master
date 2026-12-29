import { UserProfile, VocabSet, VocabWord, WordPriority } from './types';
import { PREMADE_SETS } from './premade-sets';
import { generateFriendCode } from './friends';
import { evaluateWordReview, getWordPriority } from './wordbank';
import {
  findDuplicateInWordbank,
  mergeDuplicateWords,
  normalizeWordKey,
} from './deduplicator';

const PROFILE_KEY = 'isee_upper_sm_profile_v2';
const CUSTOM_SETS_KEY = 'isee_upper_sm_custom_sets_v1';

export const DEFAULT_PROFILE: UserProfile = {
  id: 'guest_user',
  friendCode: '',
  name: 'Vocabulary Scholar',
  avatarId: 'default-student',
  title: 'Vocab Novice',
  points: 0, // Starts at 0 XP
  gems: 0,   // Starts at 0 Gems
  level: 1,
  streakDays: 0, // Starts at 0 days until studied
  lastStudyDate: '',
  wordsMastered: [],
  wordsNeedReview: [],
  wordMasteryLevels: {},
  wordProgress: {},
  wordPriorities: {},
  wordbankIds: [],
  customWordbankWords: [],
  highScores: {
    synonymPop: 0,
    tileMatchBestTime: 0,
    timedBlitz: 0,
    showdown: 0,
  },
  unlockedAvatars: ['default-student'],
  unlockedTitles: ['t-1'],
  activeTheme: 'default',
  soundEnabled: true,
  piggyBankEnabled: false,
  piggyBankCents: 0,
};

export function getTodayDateString(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function loadProfile(): UserProfile {
  if (typeof window === 'undefined') return DEFAULT_PROFILE;
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) {
      saveProfile(DEFAULT_PROFILE);
      return DEFAULT_PROFILE;
    }
    const parsed = JSON.parse(raw);
    const loaded = { ...DEFAULT_PROFILE, ...parsed };
    // Assign unique user ID and friend code if missing
    let changed = false;
    if (!loaded.id || loaded.id === 'guest_user') {
      loaded.id = 'usr_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now().toString(36);
      changed = true;
    }
    if (!loaded.friendCode) {
      loaded.friendCode = generateFriendCode(loaded.id);
      changed = true;
    }
    if (changed) {
      saveProfile(loaded);
    }
    // Safety check: ensure no residual starting points
    if (parsed.points === 120) {
      loaded.points = 0;
      loaded.gems = 0;
      saveProfile(loaded);
    }
    return loaded;
  } catch {
    const fallback = {
      ...DEFAULT_PROFILE,
      id: 'usr_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now().toString(36),
    };
    return fallback;
  }
}

export function saveProfile(profile: UserProfile): void {
  if (typeof window === 'undefined') return;
  try {
    // calculate level: every 200 points is a new level
    const calculatedLevel = Math.max(1, Math.floor(profile.points / 200) + 1);
    const updated = { ...profile, level: calculatedLevel };
    localStorage.setItem(PROFILE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage errors
  }
}

export function addPoints(amount: number, gemBonus = 0): UserProfile {
  const profile = loadProfile();
  const oldLevel = profile.level;
  const newPoints = profile.points + amount;
  const newGems = profile.gems + gemBonus;
  const newLevel = Math.max(1, Math.floor(newPoints / 200) + 1);

  // Bonus gems on level up
  let finalGems = newGems;
  if (newLevel > oldLevel) {
    finalGems += (newLevel - oldLevel) * 25;
  }

  // Update study date and streak
  const today = getTodayDateString();
  let streak = profile.streakDays;
  if (profile.lastStudyDate !== today) {
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    if (profile.lastStudyDate === yesterday) {
      streak += 1;
    } else if (!profile.lastStudyDate) {
      streak = 1;
    } else {
      streak = 1;
    }
  }

  const updated: UserProfile = {
    ...profile,
    points: newPoints,
    gems: finalGems,
    level: newLevel,
    streakDays: streak,
    bestStreakDays: Math.max(profile.bestStreakDays || 0, streak),
    lastStudyDate: today,
  };

  saveProfile(updated);
  return updated;
}

export function markWordStatus(wordId: string, status: 'mastered' | 'review'): UserProfile {
  const profile = loadProfile();
  const mastered = new Set(profile.wordsMastered);
  const review = new Set(profile.wordsNeedReview);
  const levels: Record<string, number> = { ...(profile.wordMasteryLevels || {}) };
  const wordProgress = { ...(profile.wordProgress || {}) };
  const wordPriorities: Record<string, WordPriority> = { ...(profile.wordPriorities || {}) };

  const result = evaluateWordReview(profile, wordId, status);
  wordProgress[wordId] = result.progress;
  levels[wordId] = result.progress.stage;
  wordPriorities[wordId] = result.nextPriority;

  if (result.isNowMastered) {
    mastered.add(wordId);
    review.delete(wordId);
  } else if (status === 'review') {
    mastered.delete(wordId);
    review.add(wordId);
  } else {
    review.delete(wordId);
  }

  const updated: UserProfile = {
    ...profile,
    wordsMastered: Array.from(mastered),
    wordsNeedReview: Array.from(review),
    wordMasteryLevels: levels,
    wordProgress,
    wordPriorities,
    piggyBankCents:
      status === 'mastered' && profile.piggyBankEnabled
        ? (profile.piggyBankCents || 0) + 1
        : profile.piggyBankCents || 0,
  };

  saveProfile(updated);
  return updated;
}

export function addWordsToWordbank(
  wordIds: string[],
  defaultPriority: WordPriority = 'regular'
): UserProfile {
  const profile = loadProfile();
  const allSets = getAllSets();
  const wordById = new Map<string, VocabWord>();
  allSets.forEach((s) => s.words.forEach((w) => { if (!wordById.has(w.id)) wordById.set(w.id, w); }));

  const existingKeys = new Set<string>();
  (profile.customWordbankWords || []).forEach((w) => {
    const k = normalizeWordKey(w.word);
    if (k) existingKeys.add(k);
  });
  (profile.wordbankIds || []).forEach((id) => {
    const w = wordById.get(id);
    if (w) {
      const k = normalizeWordKey(w.word);
      if (k) existingKeys.add(k);
    }
  });

  const bank = new Set(profile.wordbankIds || []);
  const priorities: Record<string, WordPriority> = { ...(profile.wordPriorities || {}) };
  const safeDefault: WordPriority = defaultPriority === 'hidden' ? 'regular' : defaultPriority;

  wordIds.forEach((id) => {
    const w = wordById.get(id);
    const key = w ? normalizeWordKey(w.word) : '';
    if (bank.has(id) || (key && existingKeys.has(key))) {
      return; // Skip duplicate word
    }
    bank.add(id);
    if (key) existingKeys.add(key);
    if (!priorities[id]) {
      const isMastered =
        profile.wordsMastered.includes(id) ||
        (profile.wordProgress?.[id]?.stage ?? 0) >= 4;
      priorities[id] = isMastered ? 'hidden' : safeDefault;
    }
  });

  const updated: UserProfile = {
    ...profile,
    wordbankIds: Array.from(bank),
    wordPriorities: priorities,
  };
  saveProfile(updated);
  return updated;
}

export function addCustomWordToWordbank(
  word: Omit<VocabWord, 'id'>,
  priority: WordPriority = 'regular'
): UserProfile {
  const profile = loadProfile();
  const allSets = getAllSets();
  const cleanWord: VocabWord = {
    ...word,
    id: `wb_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    word: word.word.trim(),
    definition: word.definition.trim(),
    partOfSpeech: word.partOfSpeech || 'noun',
    synonyms: word.synonyms.map((s) => s.trim()).filter(Boolean),
    example: (word.example || '').trim(),
  };

  // Anti-duplicate gate: never insert a duplicate word.
  // If it already exists as a custom word, merge any new synonyms/definition into it.
  const duplicate = findDuplicateInWordbank(cleanWord.word, profile, allSets);
  if (duplicate) {
    const customList = profile.customWordbankWords || [];
    const customIdx = customList.findIndex((w) => w.id === duplicate.id);
    if (customIdx !== -1) {
      const merged = mergeDuplicateWords(customList[customIdx], cleanWord);
      const nextCustom = [...customList];
      nextCustom[customIdx] = merged;
      const updated: UserProfile = {
        ...profile,
        customWordbankWords: nextCustom,
      };
      saveProfile(updated);
      return updated;
    }
    return profile;
  }

  const safePriority: WordPriority = priority === 'hidden' ? 'regular' : priority;
  const customWords = [cleanWord, ...(profile.customWordbankWords || [])];
  const bank = new Set(profile.wordbankIds || []);
  bank.add(cleanWord.id);
  const priorities: Record<string, WordPriority> = {
    ...(profile.wordPriorities || {}),
    [cleanWord.id]: safePriority,
  };

  const updated: UserProfile = {
    ...profile,
    customWordbankWords: customWords,
    wordbankIds: Array.from(bank),
    wordPriorities: priorities,
  };
  saveProfile(updated);
  return updated;
}

export function removeWordFromWordbank(wordId: string): UserProfile {
  const profile = loadProfile();
  const bank = (profile.wordbankIds || []).filter((id) => id !== wordId);
  const customWords = (profile.customWordbankWords || []).filter((w) => w.id !== wordId);
  const updated: UserProfile = {
    ...profile,
    wordbankIds: bank,
    customWordbankWords: customWords,
  };
  saveProfile(updated);
  return updated;
}

export function setWordPriority(wordId: string, priority: WordPriority): UserProfile {
  const profile = loadProfile();
  const isMastered =
    profile.wordsMastered.includes(wordId) ||
    (profile.wordProgress?.[wordId]?.stage ?? 0) >= 4;

  // Enforce: ONLY mastered words can be set to 'hidden' (extremely low priority)
  const resolvedPriority: WordPriority =
    priority === 'hidden' && !isMastered ? getWordPriority(profile, wordId) : priority;

  const priorities: Record<string, WordPriority> = {
    ...(profile.wordPriorities || {}),
    [wordId]: resolvedPriority,
  };

  const updated: UserProfile = {
    ...profile,
    wordPriorities: priorities,
  };
  saveProfile(updated);
  return updated;
}

export function recordHighScore(game: keyof UserProfile['highScores'], score: number): UserProfile {
  const profile = loadProfile();
  const current = profile.highScores[game];
  let isBetter = false;

  if (game === 'tileMatchBestTime') {
    // lower time is better, unless current is 0
    isBetter = current === 0 || score < current;
  } else {
    isBetter = score > current;
  }

  if (isBetter) {
    const updated: UserProfile = {
      ...profile,
      highScores: {
        ...profile.highScores,
        [game]: score,
      },
    };
    saveProfile(updated);
    return updated;
  }
  return profile;
}

// Custom Sets Management
export function loadCustomSets(): VocabSet[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CUSTOM_SETS_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function saveCustomSet(set: VocabSet): VocabSet[] {
  const sets = loadCustomSets();
  const existingIdx = sets.findIndex(s => s.id === set.id);
  let updated: VocabSet[];
  if (existingIdx >= 0) {
    updated = [...sets];
    updated[existingIdx] = set;
  } else {
    updated = [set, ...sets];
  }

  if (typeof window !== 'undefined') {
    localStorage.setItem(CUSTOM_SETS_KEY, JSON.stringify(updated));
  }
  return updated;
}

export function deleteCustomSet(setId: string): VocabSet[] {
  const sets = loadCustomSets().filter(s => s.id !== setId);
  if (typeof window !== 'undefined') {
    localStorage.setItem(CUSTOM_SETS_KEY, JSON.stringify(sets));
  }
  return sets;
}

export function getAllSets(): VocabSet[] {
  const custom = loadCustomSets();
  return [...PREMADE_SETS, ...custom];
}
