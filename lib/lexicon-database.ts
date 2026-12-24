export interface LexiconEntry {
  word: string;
  definition: string;
  partOfSpeech: string;
  synonyms: string[];
  antonyms?: string[];
  example: string;
}

// Built-in curated definitions and high-quality synonyms for common custom word queries
export const CURATED_VOCAB_MAP: Record<string, LexiconEntry> = {
  'hi': {
    word: 'hi',
    definition: 'An informal, friendly greeting spoken when meeting or acknowledging someone.',
    partOfSpeech: 'noun',
    synonyms: ['hello', 'greetings', 'salutations', 'hey', 'welcome'],
    antonyms: ['goodbye', 'farewell', 'bye'],
    example: 'She smiled brightly and called out "Hi!" across the courtyard.'
  },
  'hello': {
    word: 'hello',
    definition: 'A common salutation or greeting used to express welcome or start a conversation.',
    partOfSpeech: 'noun',
    synonyms: ['greeting', 'salutation', 'welcome', 'hi'],
    antonyms: ['farewell', 'goodbye'],
    example: 'He extended his hand with a warm hello.'
  },
  'happy': {
    word: 'happy',
    definition: 'Feeling or showing pleasure, contentment, or joy.',
    partOfSpeech: 'adj',
    synonyms: ['cheerful', 'joyful', 'delighted', 'content', 'ecstatic'],
    antonyms: ['sad', 'miserable', 'sorrowful'],
    example: 'The team was overjoyed and happy after winning the state championship.'
  },
  'sad': {
    word: 'sad',
    definition: 'Feeling or showing sorrow, grief, or unhappiness.',
    partOfSpeech: 'adj',
    synonyms: ['melancholy', 'gloomy', 'sorrowful', 'mournful', 'dejected'],
    antonyms: ['happy', 'cheerful', 'joyful'],
    example: 'A sad expression crossed his face when he heard the disappointing news.'
  },
  'brave': {
    word: 'brave',
    definition: 'Ready to face danger or pain without showing fear.',
    partOfSpeech: 'adj',
    synonyms: ['courageous', 'valiant', 'fearless', 'heroic', 'dauntless'],
    antonyms: ['cowardly', 'fearful', 'timid'],
    example: 'The brave rescuer navigated the turbulent waters to reach the stranded hiker.'
  },
  'smart': {
    word: 'smart',
    definition: 'Having or showing a high degree of mental ability and quick intelligence.',
    partOfSpeech: 'adj',
    synonyms: ['intelligent', 'clever', 'sharp', 'astute', 'brilliant'],
    antonyms: ['foolish', 'dense', 'dull'],
    example: 'Her smart observation solved the riddle within seconds.'
  },
  'fast': {
    word: 'fast',
    definition: 'Moving or capable of moving at high speed.',
    partOfSpeech: 'adj',
    synonyms: ['swift', 'rapid', 'quick', 'speedy', 'fleet'],
    antonyms: ['slow', 'sluggish', 'plodding'],
    example: 'The cheetah made a fast sprint across the savannah.'
  },
  'slow': {
    word: 'slow',
    definition: 'Moving or operating at a low speed; not quick.',
    partOfSpeech: 'adj',
    synonyms: ['sluggish', 'gradual', 'leisurely', 'unhurried', 'plodding'],
    antonyms: ['fast', 'rapid', 'swift'],
    example: 'Traffic crawled at a slow pace during the heavy snowstorm.'
  },
  'good': {
    word: 'good',
    definition: 'Possessing desirable qualities, high moral standards, or superior skill.',
    partOfSpeech: 'adj',
    synonyms: ['excellent', 'superb', 'virtuous', 'praiseworthy', 'splendid'],
    antonyms: ['bad', 'wicked', 'poor'],
    example: 'She produced a good piece of writing that impressed all her teachers.'
  },
  'bad': {
    word: 'bad',
    definition: 'Not meeting acceptable standards; morally objectionable or unfavorable.',
    partOfSpeech: 'adj',
    synonyms: ['awful', 'terrible', 'dreadful', 'defective', 'reprehensible'],
    antonyms: ['good', 'excellent', 'superb'],
    example: 'The traveler faced bad weather throughout the mountain pass.'
  },
  'candid': {
    word: 'candid',
    definition: 'Truthful, straightforward, and sincere in speech.',
    partOfSpeech: 'adj',
    synonyms: ['frank', 'honest', 'forthright', 'direct', 'open'],
    antonyms: ['evasive', 'deceitful', 'insincere'],
    example: 'She gave a candid assessment of the project strengths and flaws.'
  },
  'benevolent': {
    word: 'benevolent',
    definition: 'Well-meaning, kindly, and generous toward others.',
    partOfSpeech: 'adj',
    synonyms: ['charitable', 'kindhearted', 'magnanimous', 'altruistic'],
    antonyms: ['malevolent', 'malicious', 'spiteful'],
    example: 'A benevolent patron funded scholarships for dozens of students.'
  },
  'austere': {
    word: 'austere',
    definition: 'Severe or strict in manner, attitude, or appearance; devoid of luxury.',
    partOfSpeech: 'adj',
    synonyms: ['severe', 'stern', 'spartan', 'ascetic', 'unadorned'],
    antonyms: ['luxurious', 'indulgent', 'ornate'],
    example: 'The monastery was furnished in an austere and serene fashion.'
  },
  'lucid': {
    word: 'lucid',
    definition: 'Expressed clearly and easy to understand; rational and clear-headed.',
    partOfSpeech: 'adj',
    synonyms: ['clear', 'coherent', 'intelligible', 'articulate', 'comprehensible'],
    antonyms: ['confusing', 'vague', 'muddled'],
    example: 'The professor gave a lucid explanation of quantum mechanics.'
  },
  'zealous': {
    word: 'zealous',
    definition: 'Having or showing fierce enthusiasm, passion, and devotion to a cause.',
    partOfSpeech: 'adj',
    synonyms: ['passionate', 'fervent', 'ardent', 'enthusiastic', 'devoted'],
    antonyms: ['apathetic', 'indifferent', 'lukewarm'],
    example: 'The zealous volunteers planted trees all weekend long.'
  }
};
