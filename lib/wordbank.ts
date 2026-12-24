import { UserProfile, VocabSet, VocabWord, WordPriority, WordProgress } from './types';

export const PRIORITY_META: Record<
  WordPriority,
  {
    label: string;
    shortLabel: string;
    description: string;
    weight: number;
  }
> = {
  high: {
    label: 'High Priority',
    shortLabel: 'High',
    description: 'Appears most often in study sessions.',
    weight: 8,
  },
  priority: {
    label: 'Priority',
    shortLabel: 'Priority',
    description: 'Appears frequently in study sessions.',
    weight: 4,
  },
  regular: {
    label: 'Regular',
    shortLabel: 'Regular',
    description: 'Standard review frequency.',
    weight: 2,
  },
  low: {
    label: 'Low Priority',
    shortLabel: 'Low',
    description: 'Appears occasionally.',
    weight: 1,
  },
  hidden: {
    label: 'Hidden (Extremely Low)',
    shortLabel: 'Hidden',
    description: 'Mastered words only. Virtually never appears in study sessions.',
    weight: 0.02,
  },
};

export const MANUAL_PRIORITIES: WordPriority[] = ['high', 'priority', 'regular', 'low'];

export const MASTERY_STAGE_LABELS: Record<number, string> = {
  0: 'New',
  1: 'Learning',
  2: 'Familiar',
  3: 'Proficient',
  4: 'Mastered',
};

// Spaced repetition intervals required between stages (in milliseconds)
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
export const STAGE_INTERVALS_MS: Record<number, number> = {
  0: 0,
  1: 4 * HOUR, // After 1st correct, wait ~4h before counting toward Stage 2
  2: 1 * DAY,  // After Stage 2, wait 1 day before counting toward Stage 3
  3: 3 * DAY,  // After Stage 3, wait 3 days before reaching Mastered (Stage 4)
  4: 30 * DAY, // Mastered
};

// Minimum total correct answers AND minimum span of time to master a word
export const MIN_CORRECT_TO_MASTER = 4;
export const MIN_SPAN_TO_MASTER_MS = 3 * DAY;

export function getDefaultProgress(): WordProgress {
  return {
    correctCount: 0,
    wrongCount: 0,
    streak: 0,
    stage: 0,
    lastReviewedAt: 0,
    nextReviewAt: 0,
  };
}

export function getWordProgress(profile: UserProfile, wordId: string): WordProgress {
  const existing = profile.wordProgress?.[wordId];
  if (existing) return existing;
  const legacyStage = profile.wordMasteryLevels?.[wordId] || 0;
  const isMastered = profile.wordsMastered.includes(wordId);
  return {
    correctCount: isMastered ? MIN_CORRECT_TO_MASTER : legacyStage,
    wrongCount: 0,
    streak: isMastered ? MIN_CORRECT_TO_MASTER : legacyStage,
    stage: isMastered ? 4 : Math.min(3, legacyStage),
    lastReviewedAt: 0,
    nextReviewAt: 0,
    masteredAt: isMastered ? Date.now() : undefined,
  };
}

export function getWordPriority(profile: UserProfile, wordId: string): WordPriority {
  const isMastered =
    profile.wordsMastered.includes(wordId) ||
    (profile.wordProgress?.[wordId]?.stage ?? 0) >= 4;
  const stored = profile.wordPriorities?.[wordId];

  // Enforce invariant: ONLY mastered words may be 'hidden'
  if (stored === 'hidden' && !isMastered) {
    return 'regular';
  }
  if (isMastered && !stored) {
    return 'hidden';
  }
  return stored || 'regular';
}

export function getMasteryReadiness(progress: WordProgress, now = Date.now()): {
  isDue: boolean;
  msUntilDue: number;
  label: string;
} {
  if (progress.stage >= 4) {
    return { isDue: false, msUntilDue: Infinity, label: 'Mastered' };
  }
  if (!progress.nextReviewAt || now >= progress.nextReviewAt) {
    return { isDue: true, msUntilDue: 0, label: 'Ready' };
  }
  const remaining = progress.nextReviewAt - now;
  const hours = Math.ceil(remaining / HOUR);
  if (hours < 24) {
    return { isDue: false, msUntilDue: remaining, label: `Next in ${hours}h` };
  }
  const days = Math.ceil(remaining / DAY);
  return { isDue: false, msUntilDue: remaining, label: `Next in ${days}d` };
}

/**
 * Evaluates a review result and returns updated progress + automatic priority change.
 * - Mastered (Stage 4) requires getting the word right across multiple spaced sessions over time.
 * - Once Mastered, priority is automatically set to 'hidden' (Extremely Low Priority).
 * - Missing a word drops its stage back and bumps priority up so it comes back sooner.
 */
export function evaluateWordReview(
  profile: UserProfile,
  wordId: string,
  status: 'mastered' | 'review',
  now = Date.now()
): {
  progress: WordProgress;
  nextPriority: WordPriority;
  becameMastered: boolean;
  isNowMastered: boolean;
} {
  const prev = getWordProgress(profile, wordId);
  const currentPriority = getWordPriority(profile, wordId);

  if (status === 'review') {
    const nextWrongCount = prev.wrongCount + 1;
    const nextProgress: WordProgress = {
      ...prev,
      wrongCount: nextWrongCount,
      streak: 0,
      stage: prev.stage >= 4 ? 1 : Math.max(0, prev.stage - 1),
      lastReviewedAt: now,
      nextReviewAt: now, // Ready immediately
      masteredAt: undefined,
    };

    // Promote priority automatically when missed:
    // - A missed Hidden (mastered) word returns to active study at Priority.
    // - Otherwise, every 2 misses promotes the word up one priority tier:
    //   Low -> Regular -> Priority -> High.
    let nextPriority: WordPriority = currentPriority;
    if (currentPriority === 'hidden') {
      nextPriority = 'priority';
    } else if (nextWrongCount >= 2 && nextWrongCount % 2 === 0) {
      const promoteMap: Record<WordPriority, WordPriority> = {
        hidden: 'low',
        low: 'regular',
        regular: 'priority',
        priority: 'high',
        high: 'high',
      };
      nextPriority = promoteMap[currentPriority];
    }

    return {
      progress: nextProgress,
      nextPriority,
      becameMastered: false,
      isNowMastered: false,
    };
  }

  // Correct answer ('mastered' / 'Got it')
  const firstCorrectAt = prev.firstCorrectAt ?? now;
  const correctCount = prev.correctCount + 1;
  const streak = prev.streak + 1;
  const spanMs = now - firstCorrectAt;
  const isDue = !prev.nextReviewAt || now >= prev.nextReviewAt;

  let nextStage = prev.stage;
  let nextReviewAt = prev.nextReviewAt;
  let masteredAt = prev.masteredAt;
  let becameMastered = false;

  if (prev.stage < 4) {
    if (prev.stage === 0) {
      nextStage = 1;
      nextReviewAt = now + STAGE_INTERVALS_MS[1];
    } else if (isDue) {
      // Advance stage only when review interval has elapsed
      const candidateStage = Math.min(4, prev.stage + 1);
      if (
        candidateStage === 4 &&
        (correctCount < MIN_CORRECT_TO_MASTER || spanMs < MIN_SPAN_TO_MASTER_MS)
      ) {
        // Hold at Stage 3 (Proficient) until answered right enough times over a long enough span
        nextStage = 3;
        nextReviewAt = now + DAY;
      } else {
        nextStage = candidateStage;
        nextReviewAt = now + STAGE_INTERVALS_MS[nextStage];
      }
    } else {
      // Answered right again before interval elapsed — still logs correctCount & streak,
      // but doesn't rush mastery in a single sitting.
      nextStage = prev.stage;
      nextReviewAt = prev.nextReviewAt;
    }
  }

  if (prev.stage < 4 && nextStage >= 4) {
    becameMastered = true;
    masteredAt = now;
  }

  const isNowMastered = nextStage >= 4;

  // Automatic rule: once a word is mastered, set it to hidden (extremely low priority)
  const nextPriority: WordPriority = becameMastered
    ? 'hidden'
    : isNowMastered
    ? currentPriority
    : currentPriority === 'hidden'
    ? 'regular'
    : currentPriority;

  return {
    progress: {
      correctCount,
      wrongCount: prev.wrongCount,
      streak,
      stage: nextStage,
      lastReviewedAt: now,
      nextReviewAt,
      firstCorrectAt,
      masteredAt,
    },
    nextPriority,
    becameMastered,
    isNowMastered,
  };
}

/**
 * Resolve all VocabWord objects currently in the user's Wordbank
 * (both words pulled from decks and custom words added directly).
 */
export function getWordbankWords(profile: UserProfile, allSets: VocabSet[]): VocabWord[] {
  const ids = new Set(profile.wordbankIds || []);
  const map = new Map<string, VocabWord>();

  // Custom words created directly in Wordbank
  (profile.customWordbankWords || []).forEach((w) => {
    if (!map.has(w.id)) {
      map.set(w.id, w);
    }
  });

  if (ids.size > 0) {
    allSets.forEach((s) => {
      s.words.forEach((w) => {
        if (ids.has(w.id) && !map.has(w.id)) {
          map.set(w.id, w);
        }
      });
    });
  }

  return Array.from(map.values());
}

/**
 * Builds a priority-weighted study queue.
 * - 'high' words appear most frequently
 * - 'priority' words appear frequently
 * - 'regular' words appear at normal frequency
 * - 'low' words appear occasionally
 * - 'hidden' (mastered) words are excluded from normal rotation so they essentially never come up
 */
export function buildWeightedQueue(
  words: VocabWord[],
  profile: UserProfile,
  includeHidden = false
): VocabWord[] {
  if (words.length === 0) return [];

  const active = words.filter((w) => {
    const p = getWordPriority(profile, w.id);
    if (p === 'hidden' && !includeHidden) return false;
    return true;
  });

  if (active.length === 0) return includeHidden ? [...words] : [];

  const weighted: VocabWord[] = [];
  active.forEach((w) => {
    const p = getWordPriority(profile, w.id);
    const weight = p === 'hidden' ? 1 : Math.round(PRIORITY_META[p].weight);
    const copies = Math.max(1, Math.min(8, weight));
    for (let i = 0; i < copies; i++) {
      weighted.push(w);
    }
  });

  // Fisher-Yates shuffle
  for (let i = weighted.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [weighted[i], weighted[j]] = [weighted[j], weighted[i]];
  }

  // Avoid immediately repeating the exact same word back-to-back
  const result: VocabWord[] = [];
  for (const card of weighted) {
    const prev = result[result.length - 1];
    if (!prev || prev.id !== card.id) {
      result.push(card);
    }
  }

  return result.length > 0 ? result : [...active];
}
