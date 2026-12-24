import { VocabWord } from './types';
import { generateUniqueId } from './utils';

export interface ParsedCardItem {
  term: string;
  definition: string;
}

export interface ParseQuizletResult {
  items: ParsedCardItem[];
  vocabWords: VocabWord[];
  error?: string;
  detectedSeparator: 'tab' | 'comma' | 'dash' | 'custom';
}

export interface ParseQuizletOptions {
  customTermSeparator?: string;
  customRowSeparator?: string;
  swapTermDefinition?: boolean;
  reverseCardOrder?: boolean;
}

/**
 * Parses Quizlet default export text:
 * Default between term and definition: Tab (\t)
 * Default between rows: Newline (\n)
 * Also supports comma or dash separators, and handles multi-line pasted text gracefully.
 * Supports swapping term & definition and reversing list order.
 */
export function parseQuizletExport(
  rawText: string,
  optionsOrTermSep?: string | ParseQuizletOptions,
  customRowSeparator?: string
): ParseQuizletResult {
  const options: ParseQuizletOptions =
    typeof optionsOrTermSep === 'object' && optionsOrTermSep !== null
      ? optionsOrTermSep
      : {
          customTermSeparator: typeof optionsOrTermSep === 'string' ? optionsOrTermSep : undefined,
          customRowSeparator,
        };

  const {
    customTermSeparator,
    customRowSeparator: rowSeparatorOverride,
    swapTermDefinition = false,
    reverseCardOrder = false,
  } = options;

  if (!rawText || !rawText.trim()) {
    return {
      items: [],
      vocabWords: [],
      error: 'Please paste your Quizlet export text.',
      detectedSeparator: 'tab',
    };
  }

  // Normalize line endings
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // Determine row separator
  const rowSep = rowSeparatorOverride || '\n';
  const rawRows = normalized.split(rowSep).map((r) => r.trim()).filter(Boolean);

  if (rawRows.length === 0) {
    return {
      items: [],
      vocabWords: [],
      error: 'No valid rows found in the pasted text.',
      detectedSeparator: 'tab',
    };
  }

  // Detect separator if not customized
  let sep = customTermSeparator;
  let detectedType: 'tab' | 'comma' | 'dash' | 'custom' = 'tab';

  if (!sep) {
    // Check if rows have tabs
    const tabCount = rawRows.filter((r) => r.includes('\t')).length;
    if (tabCount > 0) {
      sep = '\t';
      detectedType = 'tab';
    } else {
      // Check for ' - ' or ' – ' or ' — '
      const dashCount = rawRows.filter((r) => /\s+[-–—]\s+/.test(r)).length;
      // Check for comma
      const commaCount = rawRows.filter((r) => r.includes(',')).length;

      if (dashCount >= Math.floor(rawRows.length * 0.4)) {
        sep = ' - ';
        detectedType = 'dash';
      } else if (commaCount >= Math.floor(rawRows.length * 0.4)) {
        sep = ',';
        detectedType = 'comma';
      } else {
        // Default fallback to tab
        sep = '\t';
        detectedType = 'tab';
      }
    }
  } else {
    detectedType = 'custom';
  }

  const items: ParsedCardItem[] = [];

  for (const row of rawRows) {
    let term = '';
    let definition = '';

    if (detectedType === 'dash' && sep === ' - ') {
      const match = row.match(/^(.*?)\s+[-–—]\s+(.*)$/);
      if (match) {
        term = match[1].trim();
        definition = match[2].trim();
      }
    } else {
      const idx = row.indexOf(sep);
      if (idx !== -1) {
        term = row.substring(0, idx).trim();
        definition = row.substring(idx + sep.length).trim();
      }
    }

    // Fallback if separator not found on this specific row
    if (!term && !definition) {
      // Attempt tab split first
      if (row.includes('\t')) {
        const parts = row.split('\t');
        term = parts[0].trim();
        definition = parts.slice(1).join(' ').trim();
      } else if (row.includes(' - ')) {
        const parts = row.split(' - ');
        term = parts[0].trim();
        definition = parts.slice(1).join(' - ').trim();
      } else if (row.includes(',')) {
        const parts = row.split(',');
        term = parts[0].trim();
        definition = parts.slice(1).join(',').trim();
      } else {
        term = row.trim();
        definition = row.trim();
      }
    }

    if (term && definition) {
      if (swapTermDefinition) {
        items.push({ term: definition, definition: term });
      } else {
        items.push({ term, definition });
      }
    }
  }

  if (reverseCardOrder) {
    items.reverse();
  }

  if (items.length === 0) {
    return {
      items: [],
      vocabWords: [],
      error: 'Could not detect term and definition pairs. Check that term and definition are separated by Tab, comma, or dash.',
      detectedSeparator: detectedType,
    };
  }

  // Convert to VocabWord objects
  const vocabWords: VocabWord[] = items.map((item, index) => {
    // Generate intelligent synonyms from the definition or term
    const cleanDef = item.definition;
    const synonyms: string[] = [];

    // Extract first 1-3 short keyword phrases if definition is descriptive
    const wordsInDef = cleanDef
      .replace(/[.,;?!()"]/g, '')
      .split(/\s+/)
      .filter((w) => w.length > 2);

    if (wordsInDef.length > 0) {
      synonyms.push(wordsInDef.slice(0, 2).join(' '));
    }
    if (synonyms.length === 0) {
      synonyms.push(cleanDef.slice(0, 30));
    }

    return {
      id: generateUniqueId(`imp_${index + 1}`),
      word: item.term,
      definition: item.definition,
      partOfSpeech: 'phrase/Q&A',
      synonyms: synonyms,
      example: item.definition,
      antonyms: [],
    };
  });

  return {
    items,
    vocabWords,
    detectedSeparator: detectedType,
  };
}
