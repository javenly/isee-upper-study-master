import { User } from '@supabase/auth-js';
import { UserProfile, VocabWord, WordPriority, WordProgress } from './types';
import { APP_CONFIG } from './app-config';
import { getAuthClient, getDisplayNameFromUser, getSupabaseClient } from './supabase';
import { generateFriendCode } from './friends';

const APP_KEY = APP_CONFIG.storagePrefix.replace(/_+$/, '');

interface AppScopedCloudData {
  programKey?: string;
  wordbankIds?: string[];
  customWordbankWords?: VocabWord[];
  wordPriorities?: Record<string, WordPriority>;
  wordProgress?: Record<string, WordProgress>;
  wordsMastered?: string[];
  wordsNeedReview?: string[];
  wordMasteryLevels?: Record<string, number>;
  piggyBankEnabled?: boolean;
  piggyBankCents?: number;
  tutorialDone?: boolean;
  seenNewsIds?: Record<string, boolean>;
  updatedAt?: number;
}

interface CloudProfileRow {
  id: string;
  friend_code: string;
  username: string;
  avatar_id: string;
  title: string;
  points: number;
  gems: number;
  level: number;
  streak_days: number;
  best_streak_days: number;
  last_study_date: string | null;
  last_claimed_streak_week: number;
  streak_history: string[];
  words_mastered: string[];
  words_need_review: string[];
  word_mastery_levels: Record<string, number>;
  high_scores: UserProfile['highScores'];
  unlocked_avatars: string[];
  unlocked_titles: string[];
  active_theme: string;
  sound_enabled: boolean;
  app_data?: Record<string, AppScopedCloudData> | null;
}

let cachedAppDataMap: Record<string, AppScopedCloudData> = {};
let saveTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Ensures the Supabase data client carries the authenticated @supabase/auth-js
 * session JWT so Row Level Security (auth.uid() = id) passes cleanly.
 */
async function getAuthedDbClient() {
  const supabase = getSupabaseClient();
  const auth = getAuthClient();
  if (!supabase || !auth) return null;

  const { data } = await auth.getSession();
  const session = data.session;
  if (!session) return null;

  await supabase.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  });

  return supabase;
}

/**
 * Loads the signed-in user's profile & Wordbank from public.vocab_profiles.
 * Merges cleanly with any existing local state (never wipes user data).
 */
export interface CloudSyncExtras {
  tutorialDone?: boolean;
  seenNewsIds?: Record<string, boolean>;
}

export async function loadCloudProfile(
  user: User,
  localProfile: UserProfile
): Promise<{
  profile: UserProfile;
  extras: CloudSyncExtras;
  synced: boolean;
  error?: string;
}> {
  try {
    const supabase = await getAuthedDbClient();
    if (!supabase) {
      return { profile: localProfile, extras: {}, synced: false, error: 'Not authenticated.' };
    }

    const { data, error } = await supabase
      .from('vocab_profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      return { profile: localProfile, extras: {}, synced: false, error: error.message };
    }

    const displayName = getDisplayNameFromUser(user);
    const friendCode = localProfile.friendCode || generateFriendCode(user.id);

    // No cloud row yet — create one initialized from localProfile
    if (!data) {
      const freshProfile: UserProfile = {
        ...localProfile,
        id: user.id,
        name: displayName,
        friendCode,
      };
      await saveCloudProfileNow(user, freshProfile);
      return { profile: freshProfile, extras: {}, synced: true };
    }

    const row = data as CloudProfileRow;
    cachedAppDataMap =
      row.app_data && typeof row.app_data === 'object' ? { ...row.app_data } : {};
    const appSlice: AppScopedCloudData = cachedAppDataMap[APP_KEY] || {};

    const merged: UserProfile = {
      ...localProfile,
      id: user.id,
      friendCode: row.friend_code || friendCode,
      name: row.username || displayName,
      avatarId: row.avatar_id || localProfile.avatarId,
      title: row.title || localProfile.title,
      points: typeof row.points === 'number' ? Math.max(row.points, localProfile.points) : localProfile.points,
      gems: typeof row.gems === 'number' ? row.gems : localProfile.gems,
      level: typeof row.level === 'number' ? row.level : localProfile.level,
      streakDays: typeof row.streak_days === 'number' ? row.streak_days : localProfile.streakDays,
      bestStreakDays:
        typeof row.best_streak_days === 'number' ? row.best_streak_days : localProfile.bestStreakDays,
      lastStudyDate: row.last_study_date || localProfile.lastStudyDate || '',
      lastClaimedStreakWeek:
        typeof row.last_claimed_streak_week === 'number'
          ? row.last_claimed_streak_week
          : localProfile.lastClaimedStreakWeek,
      streakHistory: Array.isArray(row.streak_history)
        ? row.streak_history
        : localProfile.streakHistory || [],
      highScores: row.high_scores || localProfile.highScores,
      unlockedAvatars: Array.isArray(row.unlocked_avatars)
        ? row.unlocked_avatars
        : localProfile.unlockedAvatars,
      unlockedTitles: Array.isArray(row.unlocked_titles)
        ? row.unlocked_titles
        : localProfile.unlockedTitles,
      activeTheme: row.active_theme || localProfile.activeTheme,
      soundEnabled:
        typeof row.sound_enabled === 'boolean' ? row.sound_enabled : localProfile.soundEnabled,
      // App-scoped Wordbank, priorities, spaced mastery & piggy bank
      wordbankIds: Array.isArray(appSlice.wordbankIds)
        ? appSlice.wordbankIds
        : localProfile.wordbankIds || [],
      customWordbankWords: Array.isArray(appSlice.customWordbankWords)
        ? appSlice.customWordbankWords
        : localProfile.customWordbankWords || [],
      wordPriorities:
        appSlice.wordPriorities && typeof appSlice.wordPriorities === 'object'
          ? appSlice.wordPriorities
          : localProfile.wordPriorities || {},
      wordProgress:
        appSlice.wordProgress && typeof appSlice.wordProgress === 'object'
          ? appSlice.wordProgress
          : localProfile.wordProgress || {},
      wordsMastered: Array.isArray(appSlice.wordsMastered)
        ? appSlice.wordsMastered
        : Array.isArray(row.words_mastered)
        ? row.words_mastered
        : localProfile.wordsMastered,
      wordsNeedReview: Array.isArray(appSlice.wordsNeedReview)
        ? appSlice.wordsNeedReview
        : Array.isArray(row.words_need_review)
        ? row.words_need_review
        : localProfile.wordsNeedReview,
      wordMasteryLevels:
        appSlice.wordMasteryLevels && typeof appSlice.wordMasteryLevels === 'object'
          ? appSlice.wordMasteryLevels
          : row.word_mastery_levels || localProfile.wordMasteryLevels || {},
      piggyBankEnabled:
        typeof appSlice.piggyBankEnabled === 'boolean'
          ? appSlice.piggyBankEnabled
          : Boolean(localProfile.piggyBankEnabled),
      piggyBankCents:
        typeof appSlice.piggyBankCents === 'number'
          ? appSlice.piggyBankCents
          : localProfile.piggyBankCents || 0,
    };

    return {
      profile: merged,
      extras: {
        tutorialDone: typeof appSlice.tutorialDone === 'boolean' ? appSlice.tutorialDone : undefined,
        seenNewsIds:
          appSlice.seenNewsIds && typeof appSlice.seenNewsIds === 'object'
            ? appSlice.seenNewsIds
            : undefined,
      },
      synced: true,
    };
  } catch (err: unknown) {
    return {
      profile: localProfile,
      extras: {},
      synced: false,
      error: err instanceof Error ? err.message : 'Cloud sync failed.',
    };
  }
}

/**
 * Immediately upserts the user's profile, Wordbank, programKey, tutorialDone, and seenNewsIds
 * into public.vocab_profiles.
 */
export async function saveCloudProfileNow(
  user: User,
  profile: UserProfile,
  extras?: CloudSyncExtras
): Promise<{ ok: boolean; error?: string }> {
  try {
    const supabase = await getAuthedDbClient();
    if (!supabase) return { ok: false, error: 'Not authenticated.' };

    const prevSlice = cachedAppDataMap[APP_KEY] || {};
    const appSlice: AppScopedCloudData = {
      programKey: APP_CONFIG.programKey,
      wordbankIds: profile.wordbankIds || [],
      customWordbankWords: profile.customWordbankWords || [],
      wordPriorities: profile.wordPriorities || {},
      wordProgress: profile.wordProgress || {},
      wordsMastered: profile.wordsMastered || [],
      wordsNeedReview: profile.wordsNeedReview || [],
      wordMasteryLevels: profile.wordMasteryLevels || {},
      piggyBankEnabled: Boolean(profile.piggyBankEnabled),
      piggyBankCents: profile.piggyBankCents || 0,
      tutorialDone:
        typeof extras?.tutorialDone === 'boolean'
          ? extras.tutorialDone
          : Boolean(prevSlice.tutorialDone),
      seenNewsIds: extras?.seenNewsIds ?? prevSlice.seenNewsIds ?? {},
      updatedAt: Date.now(),
    };

    cachedAppDataMap = {
      ...cachedAppDataMap,
      [APP_KEY]: appSlice,
    };

    const payload = {
      id: user.id,
      friend_code: profile.friendCode || generateFriendCode(user.id),
      username: profile.name || getDisplayNameFromUser(user),
      avatar_id: profile.avatarId || 'default-student',
      title: profile.title || 'Vocab Novice',
      points: Math.max(0, Math.floor(profile.points || 0)),
      gems: Math.max(0, Math.floor(profile.gems || 0)),
      level: Math.max(1, Math.floor(profile.level || 1)),
      streak_days: Math.max(0, Math.floor(profile.streakDays || 0)),
      best_streak_days: Math.max(0, Math.floor(profile.bestStreakDays || 0)),
      last_study_date: profile.lastStudyDate || null,
      last_claimed_streak_week: Math.max(0, Math.floor(profile.lastClaimedStreakWeek || 0)),
      streak_history: profile.streakHistory || [],
      words_mastered: profile.wordsMastered || [],
      words_need_review: profile.wordsNeedReview || [],
      word_mastery_levels: profile.wordMasteryLevels || {},
      high_scores: profile.highScores,
      unlocked_avatars: profile.unlockedAvatars || ['default-student'],
      unlocked_titles: profile.unlockedTitles || ['t-1'],
      active_theme: profile.activeTheme || 'default',
      sound_enabled: Boolean(profile.soundEnabled),
      app_data: cachedAppDataMap,
    };

    const { error } = await supabase.from('vocab_profiles').upsert(payload, {
      onConflict: 'id',
    });

    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Save failed.' };
  }
}

/**
 * Debounced cloud save so rapid flashcard taps batch cleanly into one Supabase upsert.
 */
export function scheduleCloudProfileSave(
  user: User,
  profile: UserProfile,
  delayMs = 600,
  extras?: CloudSyncExtras
): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveCloudProfileNow(user, profile, extras).catch(() => {});
  }, delayMs);
}

/**
 * Deletes the signed-in user's vocab_profiles row in Supabase (Danger Zone -> Delete account).
 */
export async function deleteCloudProfileData(user: User): Promise<void> {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  const supabase = await getAuthedDbClient();
  if (!supabase) return;
  await supabase.from('vocab_profiles').delete().eq('id', user.id);
  cachedAppDataMap = {};
}
