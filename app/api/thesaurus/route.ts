import { NextRequest, NextResponse } from 'next/server';
import { CURATED_VOCAB_MAP } from '@/lib/lexicon-database';
import { PREMADE_SETS } from '@/lib/premade-sets';

export interface ThesaurusResult {
  word: string;
  synonyms: string[];
  definition: string;
  partOfSpeech: string;
  example?: string;
  source: string;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const word = searchParams.get('word')?.trim().toLowerCase();

  if (!word) {
    return NextResponse.json({ error: 'Word parameter is required' }, { status: 400 });
  }

  // 1. Check curated high-priority lexicon map first
  if (CURATED_VOCAB_MAP[word]) {
    const entry = CURATED_VOCAB_MAP[word];
    return NextResponse.json({
      word: entry.word,
      synonyms: entry.synonyms,
      definition: entry.definition,
      partOfSpeech: entry.partOfSpeech,
      example: entry.example,
      source: 'Study Master Curated Lexicon',
    });
  }

  // 2. Check built-in official test decks (ISEE, SAT, ACT) for exact matches
  for (const set of PREMADE_SETS) {
    const match = set.words.find((w) => w.word.toLowerCase() === word);
    if (match) {
      return NextResponse.json({
        word: match.word,
        synonyms: match.synonyms,
        definition: match.definition,
        partOfSpeech: match.partOfSpeech,
        example: match.example,
        source: 'Study Master Official Test Lexicon',
      });
    }
  }

  let finalDefinition = '';
  let finalPartOfSpeech = '';
  let finalExample = '';
  const collectedSynonyms = new Set<string>();

  // 3. Query Free Open Dictionary API (standard REST linguistic database, no AI)
  try {
    const dictRes = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, {
      headers: { 'User-Agent': 'Study Master-Javenly/2.0' },
      signal: AbortSignal.timeout(3000),
    });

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

          entry.meanings.forEach((m: { synonyms?: string[]; definitions?: Array<{ synonyms?: string[]; example?: string }> }) => {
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
          });
        }
      }
    }
  } catch {
    // Ignore network errors
  }

  // 4. Query Datamuse Lexical Thesaurus API (standard open linguistic database, no AI)
  if (collectedSynonyms.size < 4) {
    try {
      const dmRes = await fetch(`https://api.datamuse.com/words?rel_syn=${encodeURIComponent(word)}&max=10`, {
        signal: AbortSignal.timeout(3000),
      });
      if (dmRes.ok) {
        const dmData: Array<{ word: string; score?: number }> = await dmRes.json();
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
      // Ignore network errors
    }
  }

  // 5. Fallback defaults if still empty
  if (!finalPartOfSpeech) {
    finalPartOfSpeech = 'noun';
  }
  if (!finalDefinition) {
    finalDefinition = `Relating to, describing, or characteristic of ${word}.`;
  }
  if (!finalExample) {
    finalExample = `She demonstrated a clear understanding of "${word}" in her writing.`;
  }

  const synonymsList = Array.from(collectedSynonyms).slice(0, 8);

  return NextResponse.json({
    word,
    synonyms: synonymsList,
    definition: finalDefinition,
    partOfSpeech: finalPartOfSpeech,
    example: finalExample,
    source: 'Study Master Lexicon Database',
  });
}
