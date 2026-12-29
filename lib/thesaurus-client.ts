import { CURATED_VOCAB_MAP } from './lexicon-database';
import { PREMADE_SETS } from './premade-sets';

export interface ThesaurusResult {
  word: string;
  synonyms: string[];
  definition: string;
  partOfSpeech: string;
  example?: string;
  source: string;
}

/**
 * Client-side dictionary & synonym lookup.
 * Works inside Capacitor (iOS/Android), Cloudflare Pages static export, and offline for curated words.
 * Uses only public linguistic REST APIs (no secret keys, no Gemini).
 */
export async function lookupThesaurusWord(rawWord: string): Promise<ThesaurusResult> {
  const word = rawWord.trim().toLowerCase();
  if (!word) {
    throw new Error('Word is required.');
  }

  // 1. Curated high-priority lexicon map
  if (CURATED_VOCAB_MAP[word]) {
    const entry = CURATED_VOCAB_MAP[word];
    return {
      word: entry.word,
      synonyms: entry.synonyms,
      definition: entry.definition,
      partOfSpeech: entry.partOfSpeech,
      example: entry.example,
      source: 'VocabMaster Curated Lexicon',
    };
  }

  // 2. Built-in official test decks for this app
  for (const set of PREMADE_SETS) {
    const match = set.words.find((w) => w.word.toLowerCase() === word);
    if (match) {
      return {
        word: match.word,
        synonyms: match.synonyms,
        definition: match.definition,
        partOfSpeech: match.partOfSpeech,
        example: match.example,
        source: 'VocabMaster Wordbank Lexicon',
      };
    }
  }

  let finalDefinition = '';
  let finalPartOfSpeech = '';
  let finalExample = '';
  const collectedSynonyms = new Set<string>();

  // 3. Free Open Dictionary API (CORS-enabled, no API key)
  try {
    const dictRes = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
      { signal: AbortSignal.timeout(4000) }
    );

    if (dictRes.ok) {
      const dictData = await dictRes.json();
      if (Array.isArray(dictData) && dictData.length > 0) {
        const entry = dictData[0];
        if (entry.meanings && entry.meanings.length > 0) {
          const firstMeaning = entry.meanings[0];
          if (!finalPartOfSpeech) finalPartOfSpeech = firstMeaning.partOfSpeech || 'noun';

          if (!finalDefinition && firstMeaning.definitions && firstMeaning.definitions.length > 0) {
            const defItem = firstMeaning.definitions[0];
            if (defItem.definition) finalDefinition = defItem.definition;
            if (defItem.example && !finalExample) finalExample = defItem.example;
          }

          entry.meanings.forEach(
            (m: {
              synonyms?: string[];
              definitions?: Array<{ synonyms?: string[]; example?: string }>;
            }) => {
              if (m.synonyms) {
                m.synonyms.forEach((s) => {
                  const cleanS = s.toLowerCase().trim();
                  if (cleanS !== word && !cleanS.includes(' ') && cleanS.length > 1) {
                    collectedSynonyms.add(cleanS);
                  }
                });
              }
              if (m.definitions) {
                m.definitions.forEach((d) => {
                  if (d.synonyms) {
                    d.synonyms.forEach((s) => {
                      const cleanS = s.toLowerCase().trim();
                      if (cleanS !== word && !cleanS.includes(' ') && cleanS.length > 1) {
                        collectedSynonyms.add(cleanS);
                      }
                    });
                  }
                  if (!finalExample && d.example) {
                    finalExample = d.example;
                  }
                });
              }
            }
          );
        }
      }
    }
  } catch {
    // Ignore network / timeout errors
  }

  // 4. Datamuse Lexical Thesaurus API (CORS-enabled, no API key)
  if (collectedSynonyms.size < 4) {
    try {
      const dmRes = await fetch(
        `https://api.datamuse.com/words?rel_syn=${encodeURIComponent(word)}&max=10`,
        { signal: AbortSignal.timeout(4000) }
      );
      if (dmRes.ok) {
        const dmData: Array<{ word: string }> = await dmRes.json();
        if (Array.isArray(dmData)) {
          dmData.forEach((item) => {
            const cleanS = item.word?.toLowerCase().trim();
            if (cleanS && cleanS !== word && !cleanS.includes(' ') && cleanS.length > 1) {
              collectedSynonyms.add(cleanS);
            }
          });
        }
      }
    } catch {
      // Ignore network / timeout errors
    }
  }

  if (!finalPartOfSpeech) finalPartOfSpeech = 'noun';
  if (!finalDefinition) {
    finalDefinition = `Relating to, describing, or characteristic of ${word}.`;
  }
  if (!finalExample) {
    finalExample = `She demonstrated a clear understanding of "${word}" in her writing.`;
  }

  return {
    word,
    synonyms: Array.from(collectedSynonyms).slice(0, 8),
    definition: finalDefinition,
    partOfSpeech: finalPartOfSpeech,
    example: finalExample,
    source: 'Open Dictionary & Datamuse',
  };
}
