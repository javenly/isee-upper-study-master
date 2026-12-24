import { UserProfile } from './types';
import { loadProfile, saveProfile, getTodayDateString } from './storage';

export interface WeeklyStreakReward {
  weekNumber: number;
  requiredDays: number;
  xp: number;
  gems: number;
  tierName: string;
  icon: string;
  multiplierText: string;
}

/**
 * Weekly streak rewards formula:
 * The longer the streak, the higher and more lucrative the weekly bonus!
 * Week 1 (7 days): 250 XP + 50 Gems ("Bronze Spark")
 * Week 2 (14 days): 550 XP + 110 Gems ("Silver Blaze")
 * Week 3 (21 days): 950 XP + 190 Gems ("Gold Inferno")
 * Week 4 (28 days): 1,500 XP + 300 Gems ("Diamond Supernova")
 * Week 5 (35 days): 2,200 XP + 450 Gems ("Cosmic Phoenix")
 * Week N (N >= 6): Scales by +800 XP and +160 Gems per additional week!
 */
export function calculateWeeklyStreakReward(weekNumber: number): WeeklyStreakReward {
  const safeWeek = Math.max(1, weekNumber);
  const requiredDays = safeWeek * 7;

  let xp = 250;
  let gems = 50;
  let tierName = 'Bronze Spark';
  let icon = '🔥';
  let multiplierText = '1.0x Base Bonus';

  if (safeWeek === 1) {
    xp = 250;
    gems = 50;
    tierName = 'Bronze Spark';
    icon = '🥉';
    multiplierText = '1.0x Base';
  } else if (safeWeek === 2) {
    xp = 550;
    gems = 110;
    tierName = 'Silver Blaze';
    icon = '🥈';
    multiplierText = '2.2x Value';
  } else if (safeWeek === 3) {
    xp = 950;
    gems = 190;
    tierName = 'Gold Inferno';
    icon = '🥇';
    multiplierText = '3.8x Value';
  } else if (safeWeek === 4) {
    xp = 1500;
    gems = 300;
    tierName = 'Diamond Supernova';
    icon = '💎';
    multiplierText = '6.0x Mega Bonus';
  } else if (safeWeek === 5) {
    xp = 2200;
    gems = 450;
    tierName = 'Cosmic Phoenix';
    icon = '🌌';
    multiplierText = '8.8x Epic Bonus';
  } else {
    const extraWeeks = safeWeek - 5;
    xp = 2200 + extraWeeks * 800;
    gems = 450 + extraWeeks * 160;
    tierName = `Mythic Luminary Tier ${safeWeek}`;
    icon = '👑';
    multiplierText = `${(xp / 250).toFixed(1)}x Legendary`;
  }

  return {
    weekNumber: safeWeek,
    requiredDays,
    xp,
    gems,
    tierName,
    icon,
    multiplierText,
  };
}

export interface WeeklyStreakStatus {
  currentStreak: number;
  bestStreak: number;
  completedWeeks: number;
  lastClaimedWeek: number;
  canClaimBonus: boolean;
  unclaimedWeekNumber: number | null;
  unclaimedReward: WeeklyStreakReward | null;
  dayInCurrentWeek: number; // 1 to 7
  daysUntilNextReward: number; // 0 to 6
  nextReward: WeeklyStreakReward;
  weekDayCheckmarks: boolean[]; // 7 booleans for current cycle
}

export function getWeeklyStreakStatus(profile: UserProfile): WeeklyStreakStatus {
  const currentStreak = profile.streakDays || 0;
  const bestStreak = Math.max(profile.bestStreakDays || 0, currentStreak);
  const completedWeeks = Math.floor(currentStreak / 7);
  const lastClaimedWeek = profile.lastClaimedStreakWeek || 0;

  const canClaimBonus = completedWeeks > lastClaimedWeek && completedWeeks >= 1;
  const unclaimedWeekNumber = canClaimBonus ? lastClaimedWeek + 1 : null;
  const unclaimedReward = unclaimedWeekNumber ? calculateWeeklyStreakReward(unclaimedWeekNumber) : null;

  // Day in the current 7-day cycle (1 to 7, or 0 if streak is 0)
  const remainder = currentStreak % 7;
  const dayInCurrentWeek = currentStreak === 0 ? 0 : (remainder === 0 ? 7 : remainder);
  const daysUntilNextReward = currentStreak === 0 ? 7 : (remainder === 0 ? 0 : 7 - remainder);

  const nextWeekNumber = completedWeeks + 1;
  const nextReward = calculateWeeklyStreakReward(nextWeekNumber);

  // Checkmarks for the 7 days of the current week cycle
  const weekDayCheckmarks = [false, false, false, false, false, false, false];
  const filledCount = currentStreak === 0 ? 0 : (remainder === 0 ? 7 : remainder);
  for (let i = 0; i < filledCount; i++) {
    weekDayCheckmarks[i] = true;
  }

  return {
    currentStreak,
    bestStreak,
    completedWeeks,
    lastClaimedWeek,
    canClaimBonus,
    unclaimedWeekNumber,
    unclaimedReward,
    dayInCurrentWeek,
    daysUntilNextReward,
    nextReward,
    weekDayCheckmarks,
  };
}

/**
 * Claims the next available weekly streak bonus.
 */
export function claimWeeklyStreakReward(targetWeek?: number): { profile: UserProfile; reward: WeeklyStreakReward } {
  const profile = loadProfile();
  const status = getWeeklyStreakStatus(profile);

  const weekToClaim = targetWeek || status.unclaimedWeekNumber || 1;
  const reward = calculateWeeklyStreakReward(weekToClaim);

  const newPoints = profile.points + reward.xp;
  const newGems = profile.gems + reward.gems;
  const newLevel = Math.max(1, Math.floor(newPoints / 200) + 1);

  const updated: UserProfile = {
    ...profile,
    points: newPoints,
    gems: newGems,
    level: newLevel,
    lastClaimedStreakWeek: Math.max(profile.lastClaimedStreakWeek || 0, weekToClaim),
  };

  saveProfile(updated);
  return { profile: updated, reward };
}

/**
 * Development / testing helper to advance the streak by N days
 * so the user can easily test 7-day, 14-day, 21-day milestones and rewards!
 */
export function simulateAdvanceStreak(daysToAdd = 1): UserProfile {
  const profile = loadProfile();
  const newStreak = Math.max(0, (profile.streakDays || 0) + daysToAdd);
  const newBest = Math.max(profile.bestStreakDays || 0, newStreak);

  const updated: UserProfile = {
    ...profile,
    streakDays: newStreak,
    bestStreakDays: newBest,
    lastStudyDate: getTodayDateString(),
  };

  saveProfile(updated);
  return updated;
}
