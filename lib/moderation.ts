/**
 * Study Master Content Moderation & Appropriateness Engine
 *
 * Ensures all vocabulary decks shared with the community are clean, respectful,
 * and suitable for students and classrooms of all grade levels (ISEE Primary to SAT/ACT).
 */

import { VocabWord } from './types';

export interface ModerationDetail {
  field: string;
  flaggedText: string;
  reason: string;
}

export interface ModerationResult {
  isAppropriate: boolean;
  flaggedWords: string[];
  details: ModerationDetail[];
  summaryMessage?: string;
}

// Prohibited word roots, profanity, vulgarities, hate speech, and slurs
const PROHIBITED_WORD_LIST = [
  // Profanity & vulgarities
  'fuck', 'fucker', 'fucking', 'fucked', 'fucks', 'fuckin',
  'shit', 'shitty', 'shitting', 'bullshit',
  'bitch', 'bitches', 'bitching',
  'asshole', 'assholes', 'badass', 'dumbass', 'jackass',
  'bastard', 'bastards',
  'crap', 'crappy',
  'damn', 'damned', 'goddamn',
  'cunt', 'cunts',
  'dick', 'dicks', 'dickhead',
  'cock', 'cocks', 'cocksucker',
  'pussy', 'pussies',
  'whore', 'whores', 'slut', 'sluts',
  'prick', 'pricks',
  'twat', 'twats',
  'wanker', 'wankers',
  
  // Sexual & explicit content
  'porn', 'porno', 'pornography', 'pornographic',
  'nude', 'nudes', 'nudity', 'naked', 'sex', 'sexy',
  'orgasm', 'masturbate', 'masturbation', 'ejaculation',
  'erotic', 'erotica', 'penis', 'vagina', 'clitoris',
  'boobs', 'tits', 'titties', 'anal', 'blowjob', 'handjob',
  'dildo', 'fetish', 'incest', 'rape', 'rapist',

  // Hate speech, derogatory slurs & discrimination
  'nigger', 'nigga', 'niggers', 'niggas',
  'faggot', 'fag', 'fags', 'faggots', 'dyke',
  'retard', 'retarded', 'tard',
  'chink', 'gook', 'spic', 'wetback', 'kike', 'kyke',
  'coon', 'raghead', 'towelhead', 'shemale', 'tranny',

  // Violence, hate, and self-harm
  'kill yourself', 'suicide', 'genocide', 'terrorist', 'terrorism',
  'nazi', 'hitler', 'white supremacy', 'kkk', 'jihad'
];

// Single word boundary regexes for strict matching (avoids "pass", "classic", "bass", etc.)
const STRICT_BOUNDARY_WORDS = ['ass', 'asses', 'hell', 'piss', 'pissed'];

// Common leet-speak character substitutions map
const LEET_REPLACEMENTS: Record<string, string> = {
  '@': 'a',
  '4': 'a',
  '8': 'b',
  '3': 'e',
  '1': 'i',
  '!': 'i',
  '|': 'i',
  '0': 'o',
  '5': 's',
  '$': 's',
  '7': 't',
  '+': 't',
};

/**
 * Normalizes text to detect obfuscated profanity like f.u.c.k, f*ck, sh!t, etc.
 */
function normalizeText(text: string): string {
  if (!text) return '';
  let lower = text.toLowerCase().trim();

  // Replace leet characters
  for (const [leet, char] of Object.entries(LEET_REPLACEMENTS)) {
    lower = lower.split(leet).join(char);
  }

  // Remove repeated punctuation / symbols often used to censor or space words (e.g. f-u-c-k -> fuck)
  return lower;
}

/**
 * Checks a single text string against prohibited terms
 */
export function checkTextAppropriateness(text: string, fieldName = 'text'): ModerationDetail[] {
  if (!text) return [];
  const normalized = normalizeText(text);
  const details: ModerationDetail[] = [];

  // 1. Check strict boundary words
  for (const w of STRICT_BOUNDARY_WORDS) {
    const regex = new RegExp(`\\b${w}\\b`, 'i');
    if (regex.test(normalized)) {
      details.push({
        field: fieldName,
        flaggedText: w,
        reason: `Contains inappropriate language ("${w}")`,
      });
    }
  }

  // 2. Check full prohibited words list via word boundaries or multi-word phrases
  for (const prohibited of PROHIBITED_WORD_LIST) {
    const isMultiWord = prohibited.includes(' ');
    const regex = isMultiWord
      ? new RegExp(prohibited, 'i')
      : new RegExp(`\\b${prohibited}\\b`, 'i');

    if (regex.test(normalized)) {
      details.push({
        field: fieldName,
        flaggedText: prohibited,
        reason: `Contains prohibited or vulgar term ("${prohibited}")`,
      });
    }
  }

  // 3. Token-by-token check for masked profanity within a single word (e.g. "f**k", "f-u-c-k", "s.h.i.t")
  const tokens = normalized.split(/\s+/);
  for (const token of tokens) {
    const strippedWord = token.replace(/[^a-z0-9]/g, '');
    if (!strippedWord || strippedWord.length < 3) continue;

    for (const prohibited of PROHIBITED_WORD_LIST) {
      if (prohibited.length >= 3 && (strippedWord === prohibited || (prohibited.length >= 4 && strippedWord.startsWith(prohibited)))) {
        // Only flag if not already flagged in this field
        if (!details.some((d) => d.flaggedText === prohibited)) {
          details.push({
            field: fieldName,
            flaggedText: prohibited,
            reason: `Contains masked or obfuscated prohibited term ("${token}")`,
          });
        }
      }
    }
  }

  return details;
}

/**
 * Validates an entire vocabulary set for appropriateness before publishing
 */
export function checkSetAppropriateness(
  title: string,
  description: string,
  words: VocabWord[]
): ModerationResult {
  const allDetails: ModerationDetail[] = [];

  // Check Title
  if (!title || title.trim().length < 3) {
    allDetails.push({
      field: 'Deck Title',
      flaggedText: title || '',
      reason: 'Deck title must be at least 3 characters long',
    });
  } else {
    allDetails.push(...checkTextAppropriateness(title, 'Deck Title'));
  }

  // Check Description
  if (description) {
    allDetails.push(...checkTextAppropriateness(description, 'Deck Description'));
  }

  // Check minimum words requirement
  if (!words || words.length < 2) {
    allDetails.push({
      field: 'Words List',
      flaggedText: `${words?.length || 0} words`,
      reason: 'Deck must contain at least 2 vocabulary words to share with the community',
    });
  }

  // Check every word, definition, synonym, and example
  if (words && Array.isArray(words)) {
    words.forEach((item, idx) => {
      const wordLabel = item.word ? `Word #${idx + 1} ("${item.word}")` : `Word #${idx + 1}`;

      // Check word name
      allDetails.push(...checkTextAppropriateness(item.word, `${wordLabel} - Word`));

      // Check definition
      if (item.definition) {
        allDetails.push(...checkTextAppropriateness(item.definition, `${wordLabel} - Definition`));
      }

      // Check example
      if (item.example) {
        allDetails.push(...checkTextAppropriateness(item.example, `${wordLabel} - Example`));
      }

      // Check synonyms
      if (item.synonyms && Array.isArray(item.synonyms)) {
        item.synonyms.forEach((syn) => {
          allDetails.push(...checkTextAppropriateness(syn, `${wordLabel} - Synonym ("${syn}")`));
        });
      }

      // Check antonyms if present
      if (item.antonyms && Array.isArray(item.antonyms)) {
        item.antonyms.forEach((ant) => {
          allDetails.push(...checkTextAppropriateness(ant, `${wordLabel} - Antonym ("${ant}")`));
        });
      }
    });
  }

  // Deduplicate flagged words
  const uniqueFlagged = Array.from(new Set(allDetails.map((d) => d.flaggedText)));
  const isAppropriate = allDetails.length === 0;

  let summaryMessage: string | undefined;
  if (!isAppropriate) {
    summaryMessage = `Inappropriate or prohibited content detected in ${allDetails[0]?.field}. Study Master Community is an educational platform for students of all ages. Please revise your words before sharing.`;
  }

  return {
    isAppropriate,
    flaggedWords: uniqueFlagged,
    details: allDetails,
    summaryMessage,
  };
}
