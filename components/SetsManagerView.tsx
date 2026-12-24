'use client';

import React, { useState } from 'react';
import { VocabSet, VocabWord, TestCategory, UserProfile, WordPriority } from '@/lib/types';
import { 
  Plus, 
  Search, 
  Trash2, 
  Edit3, 
  Sparkles, 
  BookOpen, 
  Clock, 
  Loader2, 
  Check, 
  Volume2, 
  X,
  Layers,
  FileDown,
  Upload,
  FileUp,
  FileText,
  HelpCircle,
  CheckCircle2,
  AlertCircle,
  ArrowLeftRight,
  ArrowUpDown,
  Share2
} from 'lucide-react';
import { playSound, speakWord, triggerHaptic } from '@/lib/audio';
import confetti from 'canvas-confetti';
import { generateUniqueId } from '@/lib/utils';
import { parseQuizletExport, ParsedCardItem } from '@/lib/quizlet-importer';

interface SetsManagerViewProps {
  allSets: VocabSet[];
  customSets: VocabSet[];
  profile: UserProfile;
  onSaveCustomSet: (set: VocabSet) => void;
  onDeleteCustomSet: (setId: string) => void;
  onLaunchStudy: (setId: string) => void;
  onLaunchTimed: (set: VocabSet) => void;
  onNavigateToCommunity?: () => void;
  onAddWordsToWordbank?: (wordIds: string[], priority?: WordPriority) => void;
}

export const SetsManagerView: React.FC<SetsManagerViewProps> = ({
  allSets,
  customSets,
  profile,
  onSaveCustomSet,
  onDeleteCustomSet,
  onLaunchStudy,
  onLaunchTimed,
  onNavigateToCommunity,
  onAddWordsToWordbank,
}) => {
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'isee' | 'sat' | 'act' | 'custom'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSet, setEditingSet] = useState<VocabSet | null>(null);

  // Quizlet Import Modal State
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importRawText, setImportRawText] = useState('');
  const [importDeckTitle, setImportDeckTitle] = useState('');
  const [importCategory, setImportCategory] = useState<TestCategory>('custom');
  const [importTermSep, setImportTermSep] = useState<'tab' | 'comma' | 'dash' | 'custom'>('tab');
  const [customTermSepValue, setCustomTermSepValue] = useState('\t');
  const [swapTermDef, setSwapTermDef] = useState(false);
  const [reverseOrder, setReverseOrder] = useState(false);

  // Form State for creating/editing custom set
  const [formTitle, setFormTitle] = useState('');
  const [formSubtitle, setFormSubtitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCategory, setFormCategory] = useState<TestCategory>('custom');
  const [autoFetchDict, setAutoFetchDict] = useState(true);
  const [wordsList, setWordsList] = useState<VocabWord[]>([]);

  // Current single word drafting form
  const [draftWord, setDraftWord] = useState('');
  const [draftPos, setDraftPos] = useState('adj');
  const [draftDef, setDraftDef] = useState('');
  const [draftSynonyms, setDraftSynonyms] = useState<string[]>([]);
  const [synonymInput, setSynonymInput] = useState('');
  const [draftExample, setDraftExample] = useState('');
  const [isFetchingSynonyms, setIsFetchingSynonyms] = useState(false);
  const [fetchError, setFetchError] = useState('');

  // Built-in sample Quizlet export matching the Spanish Picasso Q&A deck
  const PICASSO_SAMPLE_DATA = `Nacionalidad y profesión de Picasso\tFue un pintor español.
Lugar de nacimiento\tMálaga, España.
Año de nacimiento\t1881.
Niñez de Picasso\tLe gustaba dibujar.
Profesión del padre de Picasso\tTambién era pintor.
Enseñanzas del padre\tLe enseñó a usar los pinceles y los colores.
Aprendizaje temprano\tPicasso aprendió mucho de su padre.
Práctica artística\tPracticó el arte desde pequeño.
Mudanza a Barcelona\tSe mudó de joven con su familia.
Estudios en Barcelona\tEstudió arte.
Estancia en París\tVivió más tarde en París, Francia.
Vida en París\tConoció a otros artistas.
Estilo creativo\tLe gustaba crear obras diferentes.
Innovación artística\tLe gustaba probar nuevas ideas.
Etapa de realismo\tPintó personas y objetos como se ven en la vida real.
Detalles en el realismo\tSus obras tienen muchos detalles.
Período azul (color)\tUsó muchos tonos azules.
Colores oscuros\tLos usó en el período azul.
Personajes del período azul\tAparecen personas pobres, tristes y solas.
Temática del período azul\tMuestran la tristeza y la pobreza.
Inicio del período rosa\tComenzó después del período azul.
Período rosa (color)\tUsó colores más cálidos.
Tonos del período rosa\tUsó colores rosados y anaranjados.
Personajes del período rosa\tPintó personas del circo, como payasos y acróbatas.
Emoción en el período rosa\tMuestran más alegría.
Período de influencia africana\tSe inspiró en máscaras africanas.
Esculturas africanas\tInfluyeron en su arte durante este período.
Rostros en el período africano\tPintó rostros con formas simples y líneas fuertes.
El cubismo\tUsó formas geométricas para representar personas y objetos.
Apariencia en el cubismo\tLos rostros y los cuerpos parecen divididos en partes.
Perspectiva cubista\tMostró diferentes lados de una persona u objeto al mismo tiempo.
Guernica\tUna de sus pinturas más conocidas.
Año de Guernica\t1937.
Colores de Guernica\tUsó blanco, negro y gris.
Tema de Guernica\tMuestra los efectos de la guerra.
Sufrimiento en Guernica\tLo muestran las personas y los animales.
Mensaje de Guernica\tEs visto como un mensaje a favor de la paz.
Esculturas y cerámica\tPicasso también las creó.
Fallecimiento\tMurió en Francia en 1973, a los 91 años.
Legado de Picasso\tSus obras están hoy en museos de muchos países.`;

  const openQuizletImportModal = (prefillSample = false) => {
    if (prefillSample) {
      setImportRawText(PICASSO_SAMPLE_DATA);
      setImportDeckTitle('Picasso: Biografía y Obras (Q&A)');
      setImportCategory('custom');
      setImportTermSep('tab');
    } else {
      setImportRawText('');
      setImportDeckTitle('');
      setImportCategory('custom');
      setImportTermSep('tab');
    }
    setIsImportModalOpen(true);
    playSound('click', profile.soundEnabled);
  };

  const getActiveTermSeparator = (): string | undefined => {
    if (importTermSep === 'tab') return '\t';
    if (importTermSep === 'comma') return ',';
    if (importTermSep === 'dash') return ' - ';
    if (importTermSep === 'custom') return customTermSepValue || '\t';
    return undefined; // auto-detect
  };

  // Live parsed result for import modal
  const parseResult = parseQuizletExport(importRawText, {
    customTermSeparator: getActiveTermSeparator(),
    swapTermDefinition: swapTermDef,
    reverseCardOrder: reverseOrder,
  });

  const handleSwapDeckCards = (deck: VocabSet) => {
    const updatedWords = deck.words.map((w) => ({
      ...w,
      word: w.definition,
      definition: w.word,
      example: w.word,
    }));
    const updatedDeck: VocabSet = {
      ...deck,
      words: updatedWords,
    };
    onSaveCustomSet(updatedDeck);
    playSound('win', profile.soundEnabled);
    confetti({ particleCount: 35, spread: 50, origin: { y: 0.6 } });
  };

  const handleReverseDeckOrder = (deck: VocabSet) => {
    const updatedDeck: VocabSet = {
      ...deck,
      words: [...deck.words].reverse(),
    };
    onSaveCustomSet(updatedDeck);
    playSound('win', profile.soundEnabled);
    confetti({ particleCount: 35, spread: 50, origin: { y: 0.6 } });
  };

  const handleCreateDeckFromImport = () => {
    if (parseResult.items.length === 0) {
      alert('No valid flashcards found to import. Please check your text.');
      return;
    }

    const title = importDeckTitle.trim() || 'Imported Quizlet Deck';
    const newDeckId = generateUniqueId('quizlet_deck');

    const newDeck: VocabSet = {
      id: newDeckId,
      title: title,
      subtitle: `Imported Quizlet Set (${parseResult.vocabWords.length} cards)`,
      category: importCategory,
      categoryLabel: importCategory === 'custom' ? 'Quizlet Import' : importCategory.toUpperCase(),
      description: `Imported Q&A flashcard deck with ${parseResult.vocabWords.length} cards.`,
      badgeColor: 'cyan',
      isCustom: true,
      createdAt: 0,
      words: parseResult.vocabWords,
    };

    onSaveCustomSet(newDeck);
    setIsImportModalOpen(false);
    playSound('win', profile.soundEnabled);
    confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
  };

  const handleBulkAppendToCurrentDeck = () => {
    if (parseResult.vocabWords.length === 0) {
      alert('No cards parsed to append.');
      return;
    }
    setWordsList((prev) => [...prev, ...parseResult.vocabWords]);
    setIsImportModalOpen(false);
    playSound('correct', profile.soundEnabled);
  };

  const openNewSetModal = () => {
    setEditingSet(null);
    setFormTitle('');
    setFormSubtitle('Custom Vocabulary Deck');
    setFormDescription('Created with words and synonyms to practice.');
    setFormCategory('custom');
    setWordsList([]);
    resetDraftWord();
    setIsModalOpen(true);
    playSound('click', profile.soundEnabled);
  };

  const openEditSetModal = (set: VocabSet) => {
    setEditingSet(set);
    setFormTitle(set.title);
    setFormSubtitle(set.subtitle);
    setFormDescription(set.description);
    setFormCategory(set.category);
    setWordsList([...set.words]);
    resetDraftWord();
    setIsModalOpen(true);
    playSound('click', profile.soundEnabled);
  };

  const resetDraftWord = () => {
    setDraftWord('');
    setDraftPos('adj');
    setDraftDef('');
    setDraftSynonyms([]);
    setSynonymInput('');
    setDraftExample('');
    setFetchError('');
  };

  // Lookup Synonyms and Definition from Lexicon & Dictionary Database
  const handleFetchSynonyms = async (wordToFetch = draftWord) => {
    const cleanWord = wordToFetch.trim().toLowerCase();
    if (!cleanWord) return;

    setIsFetchingSynonyms(true);
    setFetchError('');

    try {
      const res = await fetch(`/api/thesaurus?word=${encodeURIComponent(cleanWord)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.definition) setDraftDef(data.definition);
        if (data.partOfSpeech) setDraftPos(data.partOfSpeech);
        if (data.synonyms && data.synonyms.length > 0) {
          const merged = Array.from(new Set([...draftSynonyms, ...data.synonyms]));
          setDraftSynonyms(merged);
        }
        if (data.example) {
          setDraftExample(data.example);
        } else if (!draftExample) {
          setDraftExample(`The ${cleanWord} context was clearly articulated.`);
        }
        playSound('correct', profile.soundEnabled);
      } else {
        setFetchError('Could not find synonyms in dictionary. Please enter synonyms manually.');
      }
    } catch {
      setFetchError('Connection error. Please enter synonyms manually.');
    } finally {
      setIsFetchingSynonyms(false);
    }
  };

  const handleAddSynonymChip = () => {
    const clean = synonymInput.trim().toLowerCase();
    if (clean && !draftSynonyms.includes(clean)) {
      setDraftSynonyms([...draftSynonyms, clean]);
      setSynonymInput('');
    }
  };

  const handleRemoveSynonymChip = (syn: string) => {
    setDraftSynonyms(draftSynonyms.filter((s) => s !== syn));
  };

  const handleAddWordToDeck = () => {
    const cleanWord = draftWord.trim();
    if (!cleanWord) return;

    if (draftSynonyms.length === 0) {
      setFetchError('Please add at least one synonym for this word.');
      return;
    }

    const newWord: VocabWord = {
      id: generateUniqueId('w'),
      word: cleanWord.toLowerCase(),
      synonyms: draftSynonyms,
      definition: draftDef.trim() || `Characterized by being ${cleanWord}.`,
      partOfSpeech: draftPos,
      example: draftExample.trim() || `She noticed how ${cleanWord} the environment was.`,
    };

    setWordsList([...wordsList, newWord]);
    resetDraftWord();
    playSound('correct', profile.soundEnabled);
  };

  const handleRemoveWordFromDeck = (wordId: string) => {
    setWordsList(wordsList.filter((w) => w.id !== wordId));
    playSound('click', profile.soundEnabled);
  };

  const handleSaveDeck = () => {
    if (!formTitle.trim()) {
      alert('Please give your deck a title.');
      return;
    }
    if (wordsList.length < 2) {
      alert('Please add at least 2 words to your vocabulary deck.');
      return;
    }

    const setId = editingSet ? editingSet.id : generateUniqueId('custom');
    const newDeck: VocabSet = {
      id: setId,
      title: formTitle.trim(),
      subtitle: formSubtitle.trim() || 'Custom Vocabulary Set',
      category: formCategory,
      categoryLabel: formCategory === 'custom' ? 'Custom Deck' : formCategory.toUpperCase(),
      description: formDescription.trim() || 'Custom word and synonym study deck.',
      badgeColor: 'emerald',
      isCustom: true,
      createdAt: editingSet?.createdAt || 0,
      words: wordsList,
    };

    onSaveCustomSet(newDeck);
    setIsModalOpen(false);
    playSound('win', profile.soundEnabled);
    confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
  };

  // Filtering sets
  const filteredSets = allSets.filter((s) => {
    if (selectedFilter === 'isee') return s.category.startsWith('isee');
    if (selectedFilter === 'sat') return s.category === 'sat';
    if (selectedFilter === 'act') return s.category === 'act';
    if (selectedFilter === 'custom') return s.isCustom;
    return true;
  });

  // Search results across words
  const searchResults = searchQuery.trim()
    ? allSets.flatMap((s) =>
        s.words
          .filter(
            (w) =>
              w.word.toLowerCase().includes(searchQuery.toLowerCase()) ||
              w.synonyms.some((syn) => syn.toLowerCase().includes(searchQuery.toLowerCase())) ||
              w.definition.toLowerCase().includes(searchQuery.toLowerCase())
          )
          .map((w) => ({ word: w, setName: s.title }))
      )
    : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-8">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 border-b border-[#e6e3dc] pb-6">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-zinc-950 tracking-tight">
            Vocabulary Decks
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Official exam word lists, Quizlet imports, and your custom decks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onNavigateToCommunity && (
            <button
              onClick={onNavigateToCommunity}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold text-xs text-zinc-700 bg-white hover:bg-stone-50 border border-[#dedad0] transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-stone-500" />
              <span>Community</span>
            </button>
          )}

          <button
            onClick={() => openQuizletImportModal(false)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold text-xs text-zinc-700 bg-white hover:bg-stone-50 border border-[#dedad0] transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-[#0088cc]" />
            <span>Import Quizlet</span>
          </button>

          <button
            onClick={openNewSetModal}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold text-xs text-white bg-zinc-900 hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New deck</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        
        {/* Filter Tabs */}
        <div className="flex items-center gap-1 p-1 bg-[#f0ede6] rounded-lg overflow-x-auto">
          {[
            { id: 'all' as const, label: 'All Decks' },
            { id: 'isee' as const, label: 'ISEE' },
            { id: 'sat' as const, label: 'SAT' },
            { id: 'act' as const, label: 'ACT' },
            { id: 'custom' as const, label: `Custom (${customSets.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                playSound('click', profile.soundEnabled);
                setSelectedFilter(tab.id);
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedFilter === tab.id
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-stone-600 hover:text-zinc-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative min-w-[260px]">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search word or synonym..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#dedad0] bg-white text-sm text-zinc-900 placeholder:text-stone-400 focus:border-zinc-900 outline-none"
          />
        </div>

      </div>

      {/* Search results banner if searching */}
      {searchQuery.trim() && (
        <div className="p-4 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900/60 space-y-3">
          <div className="text-xs font-bold text-sky-700 dark:text-sky-300">
            Found {searchResults.length} match(es) for &quot;{searchQuery}&quot;:
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {searchResults.map(({ word, setName }, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-slate-900 dark:text-white uppercase">{word.word}</span>
                  <span className="text-[10px] text-slate-400">{setName}</span>
                </div>
                <div className="text-xs text-sky-600 dark:text-sky-400">
                  Synonyms: {word.synonyms.join(', ')}
                </div>
                <div className="text-xs text-slate-500 line-clamp-1">{word.definition}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sets Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredSets.map((set) => {
          const masteredInSet = set.words.filter((w) => profile.wordsMastered.includes(w.id)).length;
          const pct = Math.round((masteredInSet / set.words.length) * 100);

          return (
            <div
              key={set.id}
              className="vm-card-interactive rounded-xl p-5 flex flex-col justify-between"
            >
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wide text-stone-500">
                    {set.categoryLabel}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {set.isCustom && (
                      <>
                        <button
                          onClick={() => handleSwapDeckCards(set)}
                          title="Swap Front & Back (Term ⇄ Definition)"
                          className="p-1.5 text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                        >
                          <ArrowLeftRight className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleReverseDeckOrder(set)}
                          title="Reverse Cards Order (1..N ⇄ N..1)"
                          className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                        >
                          <ArrowUpDown className="w-4 h-4" />
                        </button>
                        {onNavigateToCommunity && (
                          <button
                            onClick={onNavigateToCommunity}
                            title="Share to Community"
                            className="p-1.5 text-slate-400 hover:text-indigo-500 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => openEditSetModal(set)}
                          title="Edit Deck"
                          className="p-1.5 text-slate-400 hover:text-sky-500 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Delete custom deck "${set.title}"?`)) {
                              onDeleteCustomSet(set.id);
                            }
                          }}
                          title="Delete Deck"
                          className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    <span className="text-xs font-semibold text-slate-500">
                      {set.words.length} words
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                    {set.title}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {set.subtitle}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 line-clamp-2">
                    {set.description}
                  </p>
                </div>

                {/* Sample Word Chips Preview */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {set.words.slice(0, 4).map((w) => (
                    <span
                      key={w.id}
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300"
                    >
                      {w.word}
                    </span>
                  ))}
                  {set.words.length > 4 && (
                    <span className="text-[11px] text-slate-400 px-1 py-0.5">
                      +{set.words.length - 4} more
                    </span>
                  )}
                </div>

                {/* Mastery Progress Bar */}
                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Mastered</span>
                    <span>{masteredInSet} / {set.words.length} ({pct}%)</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                    <div
                      className="h-full bg-sky-500 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-3 gap-1.5 pt-4 mt-4 border-t border-[#eceae3]">
                <button
                  onClick={() => onLaunchStudy(set.id)}
                  className="flex items-center justify-center gap-1 py-2 px-2 rounded-lg text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Study</span>
                </button>
                {onAddWordsToWordbank && (
                  <button
                    onClick={() => {
                      onAddWordsToWordbank(set.words.map((w) => w.id));
                      playSound('pop', profile.soundEnabled);
                    }}
                    className="flex items-center justify-center gap-1 py-2 px-2 rounded-lg text-xs font-semibold text-zinc-700 bg-[#f5f3ee] hover:bg-[#eceae3] transition-colors cursor-pointer"
                    title="Add all words from this deck to your Wordbank"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#0088cc]" />
                    <span>
                      {set.words.every((w) => (profile.wordbankIds || []).includes(w.id))
                        ? 'Added'
                        : 'Wordbank'}
                    </span>
                  </button>
                )}
                <button
                  onClick={() => onLaunchTimed(set)}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 transition-colors"
                >
                  <Clock className="w-3.5 h-3.5 text-rose-500" />
                  <span>Timed Blitz</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* ------------------------------------------------------------- */}
      {/* MODAL: CREATE / EDIT CUSTOM SET WITH DATAMUSE THESAURUS API  */}
      {/* ------------------------------------------------------------- */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl p-6 sm:p-8 space-y-6 my-8 max-h-[90vh] overflow-y-auto">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-sky-50 dark:bg-sky-950/70 text-sky-500">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                    {editingSet ? 'Edit Custom Deck' : 'Create Custom Vocabulary Deck'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Add words and synonyms with automatic dictionary lexicon lookup
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Deck Metadata Form */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Deck Title *
                </label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. 8th Grade Hard Synonyms"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Category Tag
                </label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value as TestCategory)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="custom">Custom Deck</option>
                  <option value="isee-lower">ISEE Lower</option>
                  <option value="isee-middle">ISEE Middle</option>
                  <option value="isee-upper">ISEE Upper</option>
                  <option value="sat">SAT Prep</option>
                  <option value="act">ACT Prep</option>
                </select>
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Deck Description
                </label>
                <input
                  type="text"
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="e.g. Essential words and synonyms for upcoming exam"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            {/* Word Addition Section */}
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                  Add Word to Deck
                </div>
                
                {/* Auto-lookup in Dictionary Checkbox */}
                <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-semibold text-sky-600 dark:text-sky-400">
                  <input
                    type="checkbox"
                    checked={autoFetchDict}
                    onChange={(e) => setAutoFetchDict(e.target.checked)}
                    className="w-4 h-4 rounded text-sky-500 focus:ring-sky-400 cursor-pointer"
                  />
                  <span>Auto-lookup in Dictionary</span>
                </label>
              </div>

              {/* Word Input + Fetch Button */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={draftWord}
                  onChange={(e) => {
                    setDraftWord(e.target.value);
                    setFetchError('');
                  }}
                  onBlur={() => {
                    if (autoFetchDict && draftWord.trim() && draftSynonyms.length === 0) {
                      handleFetchSynonyms(draftWord);
                    }
                  }}
                  placeholder="Enter vocabulary word (e.g. 'candid', 'benevolent')..."
                  className="flex-1 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-sky-500"
                />
                
                <button
                  type="button"
                  onClick={() => handleFetchSynonyms(draftWord)}
                  disabled={!draftWord.trim() || isFetchingSynonyms}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-sky-500 hover:bg-sky-600 disabled:opacity-50 transition-all flex items-center gap-1.5 shrink-0"
                >
                  {isFetchingSynonyms ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Searching...</span>
                    </>
                  ) : (
                    <>
                      <Search className="w-4 h-4" />
                      <span>Find Synonyms</span>
                    </>
                  )}
                </button>
              </div>

              {fetchError && (
                <p className="text-xs text-rose-500 font-medium">{fetchError}</p>
              )}

              {/* Definition & Part of Speech */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-1 space-y-1">
                  <label className="text-[11px] font-bold text-slate-500 uppercase">Part of Speech</label>
                  <select
                    value={draftPos}
                    onChange={(e) => setDraftPos(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    <option value="adj">adj (adjective)</option>
                    <option value="noun">noun</option>
                    <option value="verb">verb</option>
                    <option value="adv">adv (adverb)</option>
                  </select>
                </div>

                <div className="sm:col-span-3 space-y-1">
                  <label className="text-[11px] font-bold text-slate-500 uppercase">Definition</label>
                  <input
                    type="text"
                    value={draftDef}
                    onChange={(e) => setDraftDef(e.target.value)}
                    placeholder="Definition of the word..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Synonyms Chips */}
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-500 uppercase">
                  Synonyms (at least 1 required)
                </label>
                
                {/* Active Synonyms Chips */}
                <div className="flex flex-wrap gap-2 min-h-[36px] p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  {draftSynonyms.map((syn, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 text-xs font-bold border border-sky-200/60 dark:border-sky-800/60"
                    >
                      <span>{syn}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSynonymChip(syn)}
                        className="hover:text-rose-500"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}

                  {draftSynonyms.length === 0 && (
                    <span className="text-xs text-slate-400 italic">
                      No synonyms added yet. Click &quot;Find Synonyms&quot; above or type below.
                    </span>
                  )}
                </div>

                {/* Add Custom Synonym input */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={synonymInput}
                    onChange={(e) => setSynonymInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSynonymChip();
                      }
                    }}
                    placeholder="Type additional synonym and press Add..."
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddSynonymChip}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300"
                  >
                    Add Synonym
                  </button>
                </div>
              </div>

              {/* Add Word Button */}
              <button
                type="button"
                onClick={handleAddWordToDeck}
                className="w-full py-2.5 rounded-xl font-bold text-xs text-white bg-emerald-500 hover:bg-emerald-600 shadow-sm transition-colors flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Add Word to Custom Deck</span>
              </button>
            </div>

            {/* List of Added Words in this Deck */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 gap-2">
                <span>Words in this Deck ({wordsList.length})</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsImportModalOpen(true);
                      playSound('click', profile.soundEnabled);
                    }}
                    className="text-xs text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300 flex items-center gap-1 font-semibold"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Paste Quizlet / Q&A text</span>
                  </button>
                  <span className="text-slate-400 text-xs">· Min 2 words required</span>
                </div>
              </div>

              <div className="max-h-48 overflow-y-auto space-y-2 border border-slate-200 dark:border-slate-700 rounded-2xl p-2 bg-slate-50 dark:bg-slate-900">
                {wordsList.map((w, idx) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-400">#{idx + 1}</span>
                        <span className="text-sm font-bold text-slate-900 dark:text-white uppercase">{w.word}</span>
                        <span className="text-[10px] text-slate-400">({w.partOfSpeech})</span>
                      </div>
                      <div className="text-xs text-sky-600 dark:text-sky-400 font-medium">
                        Synonyms: {w.synonyms.join(', ')}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveWordFromDeck(w.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}

                {wordsList.length === 0 && (
                  <div className="text-center py-6 text-xs text-slate-400 italic">
                    No words added yet. Type a word above and click &quot;Find Synonyms&quot; or paste Quizlet flashcards!
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleSaveDeck}
                className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-sky-500 hover:bg-sky-600 shadow-md shadow-sky-500/20"
              >
                Save Custom Deck
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: QUIZLET DEFAULT EXPORT IMPORTER (TAB + NEWLINE)        */}
      {/* ------------------------------------------------------------- */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative w-full max-w-3xl bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl p-6 sm:p-8 space-y-6 my-8 max-h-[92vh] overflow-y-auto">
            
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-700 gap-4">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-2xl bg-sky-50 dark:bg-sky-950/70 text-sky-500 shrink-0">
                  <FileUp className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                    Import from Quizlet / Text
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Paste default Quizlet export format (terms and definitions separated by Tab, rows separated by Newline).
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsImportModalOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Sample & Helper Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/80">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Need a sample?
                </span>
                <button
                  type="button"
                  onClick={() => openQuizletImportModal(true)}
                  className="px-3 py-1 rounded-lg text-xs font-bold text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/80 hover:bg-sky-100 border border-sky-200/60 dark:border-sky-800 transition-colors"
                >
                  Load Picasso Spanish Q&amp;A (40 cards)
                </button>
              </div>

              {importRawText && (
                <button
                  type="button"
                  onClick={() => {
                    setImportRawText('');
                    setImportDeckTitle('');
                  }}
                  className="text-xs text-slate-400 hover:text-rose-500 transition-colors font-medium"
                >
                  Clear Text
                </button>
              )}
            </div>

            {/* Deck Configuration Form */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Deck Title *
                </label>
                <input
                  type="text"
                  value={importDeckTitle}
                  onChange={(e) => setImportDeckTitle(e.target.value)}
                  placeholder="e.g. Spanish: Picasso History &amp; Art"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Category Tag
                </label>
                <select
                  value={importCategory}
                  onChange={(e) => setImportCategory(e.target.value as TestCategory)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="custom">Custom Deck</option>
                  <option value="isee-lower">ISEE Lower</option>
                  <option value="isee-middle">ISEE Middle</option>
                  <option value="isee-upper">ISEE Upper</option>
                  <option value="sat">SAT Prep</option>
                  <option value="act">ACT Prep</option>
                </select>
              </div>
            </div>

            {/* Separator Controls */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Between Term and Definition
                </label>
                <span className="text-[11px] text-slate-500">
                  Quizlet default: <strong className="text-sky-600 dark:text-sky-400">Tab</strong>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'tab' as const, label: 'Tab (Quizlet Default)' },
                  { id: 'comma' as const, label: 'Comma (,)' },
                  { id: 'dash' as const, label: 'Dash ( - )' },
                  { id: 'custom' as const, label: 'Custom' },
                ].map((sep) => (
                  <button
                    key={sep.id}
                    type="button"
                    onClick={() => {
                      setImportTermSep(sep.id);
                      playSound('click', profile.soundEnabled);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      importTermSep === sep.id
                        ? 'bg-sky-500 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {sep.label}
                  </button>
                ))}

                {importTermSep === 'custom' && (
                  <input
                    type="text"
                    value={customTermSepValue}
                    onChange={(e) => setCustomTermSepValue(e.target.value)}
                    placeholder="Enter separator..."
                    className="w-28 px-2.5 py-1 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                )}
              </div>
            </div>

            {/* Orientation & Sequence Controls (Swap Front/Back & Reverse) */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/80">
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <ArrowLeftRight className="w-4 h-4 text-amber-500" />
                  <span>Card Orientation &amp; Sequence</span>
                </div>
                <div className="text-[11px] text-slate-500">
                  {swapTermDef 
                    ? "Swapped: Column 2 (Definition/Answer) is Front, Column 1 is Back" 
                    : "Standard: Column 1 (Term/Question) is Front, Column 2 is Back"}
                  {reverseOrder && " · Order is Reversed (N → 1)"}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSwapTermDef(!swapTermDef);
                    playSound('click', profile.soundEnabled);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow-xs ${
                    swapTermDef
                      ? 'bg-amber-500 text-white ring-2 ring-amber-400'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>{swapTermDef ? '✓ Swapped Front & Back' : 'Swap Front ⇄ Back'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setReverseOrder(!reverseOrder);
                    playSound('click', profile.soundEnabled);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow-xs ${
                    reverseOrder
                      ? 'bg-rose-500 text-white ring-2 ring-rose-400'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  <span>{reverseOrder ? '✓ Reversed (N → 1)' : 'Reverse Card Order'}</span>
                </button>
              </div>
            </div>

            {/* Paste Raw Textarea */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Paste Export Text
                </label>
                <span className="text-slate-500">
                  {importRawText ? `${importRawText.split('\n').filter(Boolean).length} rows entered` : 'Ready to paste'}
                </span>
              </div>

              <textarea
                rows={8}
                value={importRawText}
                onChange={(e) => setImportRawText(e.target.value)}
                placeholder={`Paste your Quizlet text here, for example:\nNacionalidad y profesión de Picasso\tFue un pintor español.\nLugar de nacimiento\tMálaga, España.\nAño de nacimiento\t1881.`}
                className="w-full font-mono text-xs p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-sky-500 transition-all"
              />
            </div>

            {/* Live Parsing Feedback Banner */}
            {importRawText.trim() && (
              <div className={`p-3.5 rounded-2xl flex items-center justify-between gap-3 text-xs border ${
                parseResult.items.length > 0 
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300' 
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-300'
              }`}>
                <div className="flex items-center gap-2 font-medium">
                  {parseResult.items.length > 0 ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>
                        Successfully parsed <strong>{parseResult.items.length} cards</strong>!
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                      <span>{parseResult.error || 'Could not parse cards. Please check the delimiter.'}</span>
                    </>
                  )}
                </div>

                <span className="text-[11px] opacity-80 shrink-0">
                  Delimiter: {parseResult.detectedSeparator}
                </span>
              </div>
            )}

            {/* Live Table Preview */}
            {parseResult.items.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                  <span>Preview of Parsed Cards ({parseResult.items.length})</span>
                  <span className="text-slate-500">Scroll to inspect</span>
                </div>

                <div className="max-h-56 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs divide-y divide-slate-100 dark:divide-slate-800">
                  <div className="grid grid-cols-12 gap-2 p-2.5 bg-slate-50 dark:bg-slate-800/80 font-bold text-slate-500 uppercase text-[10px] tracking-wider sticky top-0 z-10 border-b border-slate-200/80 dark:border-slate-700">
                    <div className="col-span-1">#</div>
                    <div className="col-span-5">
                      <span>{swapTermDef ? 'Answer / Definition (Front)' : 'Question / Term (Front)'}</span>
                    </div>
                    <div className="col-span-6">
                      <span>{swapTermDef ? 'Question / Term (Back)' : 'Answer / Definition (Back)'}</span>
                    </div>
                  </div>

                  {parseResult.items.map((card, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 p-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                      <div className="col-span-1 font-semibold text-slate-400">
                        {idx + 1}
                      </div>
                      <div className="col-span-5 font-bold text-slate-900 dark:text-white">
                        {card.term}
                      </div>
                      <div className="col-span-6 text-slate-600 dark:text-slate-300 leading-relaxed">
                        {card.definition}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                Cancel
              </button>

              <div className="flex items-center gap-3">
                {isModalOpen && parseResult.vocabWords.length > 0 && (
                  <button
                    type="button"
                    onClick={handleBulkAppendToCurrentDeck}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/80 hover:bg-sky-100 border border-sky-200 dark:border-sky-800"
                  >
                    Append to Open Deck (+{parseResult.vocabWords.length})
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCreateDeckFromImport}
                  disabled={parseResult.items.length === 0}
                  className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 disabled:opacity-40 disabled:pointer-events-none shadow-md shadow-sky-500/20 active:scale-95 transition-all"
                >
                  Create Deck ({parseResult.items.length} Cards)
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
