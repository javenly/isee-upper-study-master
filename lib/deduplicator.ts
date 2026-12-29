import { UserProfile, VocabSet, VocabWord, WordPriority, WordProgress } from './types';

const PRIORITY_RANK: Record<WordPriority, number> = {
  high: 4,
  priority: 3,
  regular: 2,
  low: 1,
  hidden: 0,
};

/**
 * Normalizes a word string for reliable duplicate detection.
 * Trims whitespace, collapses spaces, lowercases, and strips outer punctuation.
 */
export function normalizeWordKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
}

/**
 * Merges two VocabWord objects representing the same normalized word,
 * preserving the best definition, example sentence, and all unique synonyms/antonyms.
 */
export function mergeDuplicateWords(keeper: VocabWord, incoming: VocabWord): VocabWord {
  const key = normalizeWordKey(keeper.word);
  const synSeen = new Set<string>();
  const mergedSynonyms: string[] = [];

  for (const s of [...(keeper.synonyms || []), ...(incoming.synonyms || [])]) {
    const clean = s.trim();
    const sk = normalizeWordKey(clean);
    if (clean && sk && sk !== key && !synSeen.has(sk)) {
      synSeen.add(sk);
      mergedSynonyms.push(clean);
    }
  }

  const antSeen = new Set<string>();
  const mergedAntonyms: string[] = [];
  for (const a of [...(keeper.antonyms || []), ...(incoming.antonyms || [])]) {
    const clean = a.trim();
    const ak = normalizeWordKey(clean);
    if (clean && ak && !antSeen.has(ak)) {
      antSeen.add(ak);
      mergedAntonyms.push(clean);
    }
  }

  const keeperDef = (keeper.definition || '').trim();
  const incomingDef = (incoming.definition || '').trim();
  const bestDefinition =
    incomingDef.length > keeperDef.length ? incomingDef : keeperDef;

  const keeperEx = (keeper.example || '').trim();
  const incomingEx = (incoming.example || '').trim();
  const bestExample = keeperEx || incomingEx;

  return {
    ...keeper,
    definition: bestDefinition,
    partOfSpeech: keeper.partOfSpeech || incoming.partOfSpeech || 'noun',
    synonyms: mergedSynonyms,
    example: bestExample,
    ...(mergedAntonyms.length > 0 ? { antonyms: mergedAntonyms } : {}),
  };
}

/**
 * Checks whether a word already exists in the user's Wordbank
 * (checking both custom words and words pulled from sets).
 */
export function findDuplicateInWordbank(
  rawWord: string,
  profile: UserProfile,
  allSets: VocabSet[]
): VocabWord | null {
  const targetKey = normalizeWordKey(rawWord);
  if (!targetKey) return null;

  // Check custom Wordbank words first
  for (const w of profile.customWordbankWords || []) {
    if (normalizeWordKey(w.word) === targetKey) {
      return w;
    }
  }

  // Check words referenced by wordbankIds in allSets
  const bankIds = new Set(profile.wordbankIds || []);
  for (const s of allSets) {
    for (const w of s.words) {
      if (bankIds.has(w.id) && normalizeWordKey(w.word) === targetKey) {
        return w;
      }
    }
  }

  return null;
}

export interface DedupeSweepResult {
  profile: UserProfile;
  removedCount: number;
  mergedCustomCount: number;
  changed: boolean;
}

/**
 * Anti-Duplicate Startup Sweep.
 * Scans the entire Wordbank (custom words + wordbankIds across all sets),
 * merges duplicate custom entries, removes duplicate wordbankIds, and preserves
 * the highest mastery progress and priority for every unique word.
 */
export function runAntiDuplicateSweep(
  profile: UserProfile,
  allSets: VocabSet[]
): DedupeSweepResult {
  const customWords = profile.customWordbankWords || [];
  const wordbankIds = profile.wordbankIds || [];
  const wordProgress: Record<string, WordProgress> = { ...(profile.wordProgress || {}) };
  const wordPriorities: Record<string, WordPriority> = { ...(profile.wordPriorities || {}) };
  const wordMasteryLevels: Record<string, number> = { ...(profile.wordMasteryLevels || {}) };
  const masteredSet = new Set(profile.wordsMastered || []);
  const reviewSet = new Set(profile.wordsNeedReview || []);

  // Index set words by ID for fast lookup
  const setWordById = new Map<string, VocabWord>();
  for (const s of allSets) {
    for (const w of s.words) {
      if (!setWordById.has(w.id)) {
        setWordById.set(w.id, w);
      }
    }
  }

  // Step 1: Deduplicate customWordbankWords by normalized word
  const keeperByKey = new Map<string, { id: string; word: VocabWord; isCustom: boolean }>();
  const dedupedCustomWords: VocabWord[] = [];
  const customIdMap = new Map<string, string>(); // droppedId -> keeperId
  let mergedCustomCount = 0;

  for (const cw of customWords) {
    const key = normalizeWordKey(cw.word);
    if (!key) continue;
    const existing = keeperByKey.get(key);
    if (existing) {
      const merged = mergeDuplicateWords(existing.word, cw);
      existing.word = merged;
      customIdMap.set(cw.id, existing.id);
      mergedCustomCount++;
      // Replace keeper inside dedupedCustomWords
      const idx = dedupedCustomWords.findIndex((x) => x.id === existing.id);
      if (idx !== -1) dedupedCustomWords[idx] = merged;
    } else {
      const copy: VocabWord = { ...cw, synonyms: [...(cw.synonyms || [])] };
      keeperByKey.set(key, { id: cw.id, word: copy, isCustom: true });
      dedupedCustomWords.push(copy);
    }
  }

  // Helper to merge progress/priority from a dropped duplicate ID into its keeper ID
  function foldMeta(droppedId: string, keeperId: string) {
    if (droppedId === keeperId) return;
    if (masteredSet.has(droppedId)) {
      masteredSet.add(keeperId);
      masteredSet.delete(droppedId);
    }
    if (reviewSet.has(droppedId)) {
      if (!masteredSet.has(keeperId)) reviewSet.add(keeperId);
      reviewSet.delete(droppedId);
    }

    const dropProg = wordProgress[droppedId];
    const keepProg = wordProgress[keeperId];
    if (dropProg) {
      if (!keepProg || dropProg.stage > keepProg.stage) {
        wordProgress[keeperId] = {
          ...dropProg,
          correctCount: Math.max(dropProg.correctCount, keepProg?.correctCount || 0),
          wrongCount: Math.max(dropProg.wrongCount, keepProg?.wrongCount || 0),
        };
      } else {
        wordProgress[keeperId] = {
          ...keepProg,
          correctCount: Math.max(keepProg.correctCount, dropProg.correctCount),
          wrongCount: Math.max(keepProg.wrongCount, dropProg.wrongCount),
        };
      }
      wordMasteryLevels[keeperId] = wordProgress[keeperId].stage;
    }

    const dropPrio = wordPriorities[droppedId];
    const keepPrio = wordPriorities[keeperId];
    if (dropPrio) {
      if (!keepPrio || PRIORITY_RANK[dropPrio] > PRIORITY_RANK[keepPrio]) {
        wordPriorities[keeperId] = dropPrio;
      }
    }
  }

  // Fold metadata for merged custom words
  customIdMap.forEach((keeperId, droppedId) => {
    foldMeta(droppedId, keeperId);
  });

  // Step 2: Deduplicate wordbankIds across both custom words and set words
  const seenIds = new Set<string>();
  const dedupedBankIds: string[] = [];
  let removedCount = mergedCustomCount;

  for (const id of wordbankIds) {
    const resolvedId = customIdMap.get(id) || id;
    if (seenIds.has(resolvedId)) {
      removedCount++;
      continue;
    }

    const cw = dedupedCustomWords.find((x) => x.id === resolvedId);
    const wordObj = cw || setWordById.get(resolvedId);
    if (!wordObj) {
      // Unknown ID (keep as-is once so we don't accidentally drop valid user data)
      seenIds.add(resolvedId);
      dedupedBankIds.push(resolvedId);
      continue;
    }

    const key = normalizeWordKey(wordObj.word);
    const existing = keeperByKey.get(key);
    if (existing && existing.id !== resolvedId) {
      // Duplicate word across sets (or matching a custom word)
      foldMeta(resolvedId, existing.id);
      if (!seenIds.has(existing.id)) {
        seenIds.add(existing.id);
        dedupedBankIds.push(existing.id);
      }
      removedCount++;
    } else {
      keeperByKey.set(key, { id: resolvedId, word: wordObj, isCustom: Boolean(cw) });
      seenIds.add(resolvedId);
      dedupedBankIds.push(resolvedId);
    }
  }

  const changed =
    removedCount > 0 ||
    dedupedCustomWords.length !== customWords.length ||
    dedupedBankIds.length !== wordbankIds.length;

  if (!changed) {
    return { profile, removedCount: 0, mergedCustomCount: 0, changed: false };
  }

  const nextProfile: UserProfile = {
    ...profile,
    customWordbankWords: dedupedCustomWords,
    wordbankIds: dedupedBankIds,
    wordsMastered: Array.from(masteredSet),
    wordsNeedReview: Array.from(reviewSet),
    wordMasteryLevels,
    wordProgress,
    wordPriorities,
  };

  return {
    profile: nextProfile,
    removedCount,
    mergedCustomCount,
    changed: true,
  };
}
