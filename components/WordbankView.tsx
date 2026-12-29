'use client';

import React, { useMemo, useState } from 'react';
import { UserProfile, VocabSet, VocabWord, WordPriority } from '@/lib/types';
import {
  getWordbankWords,
  getWordPriority,
  getWordProgress,
  getMasteryReadiness,
  MANUAL_PRIORITIES,
  MASTERY_STAGE_LABELS,
  PRIORITY_META,
} from '@/lib/wordbank';
import { BookOpen, Play, Search, Trash2, Volume2, EyeOff, RotateCcw, Plus, X, Loader2 } from 'lucide-react';
import { playSound, speakWord } from '@/lib/audio';
import { APP_CONFIG } from '@/lib/app-config';
import { lookupThesaurusWord } from '@/lib/thesaurus-client';
import { findDuplicateInWordbank } from '@/lib/deduplicator';

interface WordbankViewProps {
  profile: UserProfile;
  allSets: VocabSet[];
  onSetPriority: (wordId: string, priority: WordPriority) => void;
  onRemoveWord: (wordId: string) => void;
  onAddCustomWord: (word: Omit<VocabWord, 'id'>, priority: WordPriority) => void;
  onStartStudyWordbank: () => void;
  onGoToDecks: () => void;
}

const PRIORITY_BADGE: Record<WordPriority, string> = {
  high: 'bg-red-50 text-[#dc352c] border-red-200',
  priority: 'bg-sky-50 text-[#0088cc] border-sky-200',
  regular: 'bg-[#f3f1ec] text-zinc-700 border-[#e6e3dc]',
  low: 'bg-white text-stone-500 border-[#e6e3dc]',
  hidden: 'bg-[#faf9f6] text-stone-400 border-[#e6e3dc]',
};

export const WordbankView: React.FC<WordbankViewProps> = ({
  profile,
  allSets,
  onSetPriority,
  onRemoveWord,
  onAddCustomWord,
  onStartStudyWordbank,
  onGoToDecks,
}) => {
  const [filter, setFilter] = useState<'active' | WordPriority>('active');
  const [search, setSearch] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newWord, setNewWord] = useState('');
  const [newDef, setNewDef] = useState('');
  const [newPos, setNewPos] = useState('noun');
  const [newSynonyms, setNewSynonyms] = useState('');
  const [newExample, setNewExample] = useState('');
  const [newPriority, setNewPriority] = useState<WordPriority>('regular');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupStatus, setLookupStatus] = useState<string | null>(null);
  const [duplicateError, setDuplicateError] = useState<string | null>(null);

  const handleAutoFillWord = async () => {
    const query = newWord.trim();
    if (!query) {
      setLookupStatus('Enter a word first.');
      return;
    }
    setIsLookingUp(true);
    setLookupStatus(null);
    try {
      const data = await lookupThesaurusWord(query);
      if (data.definition) setNewDef(data.definition);
      if (data.partOfSpeech) {
        const pos = String(data.partOfSpeech).toLowerCase();
        if (pos.includes('verb')) setNewPos('verb');
        else if (pos.includes('adj')) setNewPos('adj');
        else if (pos.includes('adv')) setNewPos('adv');
        else if (pos.includes('noun')) setNewPos('noun');
        else setNewPos('noun');
      }
      if (Array.isArray(data.synonyms) && data.synonyms.length > 0) {
        setNewSynonyms(data.synonyms.join(', '));
      }
      if (data.example) setNewExample(data.example);
      setLookupStatus(
        data.source ? `Filled from ${data.source}` : 'Definition and synonyms filled.'
      );
      playSound('click', profile.soundEnabled);
    } catch {
      setLookupStatus('Lookup failed. You can still enter fields manually.');
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleSubmitCustomWord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWord.trim() || !newDef.trim()) return;

    // Anti-duplicate check before adding
    const existing = findDuplicateInWordbank(newWord, profile, allSets);
    if (existing) {
      setDuplicateError(`"${existing.word}" is already in your Wordbank.`);
      playSound('wrong', profile.soundEnabled);
      return;
    }

    onAddCustomWord(
      {
        word: newWord.trim(),
        definition: newDef.trim(),
        partOfSpeech: newPos,
        synonyms: newSynonyms
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        example: newExample.trim(),
      },
      newPriority
    );
    setNewWord('');
    setNewDef('');
    setNewPos('noun');
    setNewSynonyms('');
    setNewExample('');
    setNewPriority('regular');
    setLookupStatus(null);
    setDuplicateError(null);
    setIsAddModalOpen(false);
    playSound('pop', profile.soundEnabled);
  };

  const allBankWords = useMemo(
    () => getWordbankWords(profile, allSets),
    [profile, allSets]
  );

  const counts = useMemo(() => {
    const c = { active: 0, high: 0, priority: 0, regular: 0, low: 0, hidden: 0 };
    allBankWords.forEach((w) => {
      const p = getWordPriority(profile, w.id);
      c[p] += 1;
      if (p !== 'hidden') c.active += 1;
    });
    return c;
  }, [allBankWords, profile]);

  const filteredWords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allBankWords
      .filter((w) => {
        const p = getWordPriority(profile, w.id);
        if (filter === 'active') {
          if (p === 'hidden') return false;
        } else if (p !== filter) {
          return false;
        }
        if (!q) return true;
        return (
          w.word.toLowerCase().includes(q) ||
          w.definition.toLowerCase().includes(q) ||
          w.synonyms.some((s) => s.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        const order: Record<WordPriority, number> = {
          high: 0,
          priority: 1,
          regular: 2,
          low: 3,
          hidden: 4,
        };
        const pa = getWordPriority(profile, a.id);
        const pb = getWordPriority(profile, b.id);
        if (order[pa] !== order[pb]) return order[pa] - order[pb];
        return a.word.localeCompare(b.word);
      });
  }, [allBankWords, profile, filter, search]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#e6e3dc] pb-6">
        <div className="space-y-1">
          <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-zinc-950">
            Wordbank
          </h1>
          <p className="text-sm text-stone-600 max-w-xl">
            The words you are actively studying. Adjust priority to control how often words appear.
            Mastered words automatically move to <span className="font-medium text-zinc-800">Hidden</span> and almost never come up.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              playSound('click', profile.soundEnabled);
              setIsAddModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold text-zinc-800 bg-white hover:bg-stone-50 border border-[#dedad0] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#0088cc]" />
            <span>Add word</span>
          </button>

          {APP_CONFIG.showDecksTab && (
            <button
              type="button"
              onClick={() => {
                playSound('click', profile.soundEnabled);
                onGoToDecks();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold text-zinc-700 bg-white hover:bg-stone-50 border border-[#dedad0] transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-stone-500" />
              <span>From decks</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              playSound('click', profile.soundEnabled);
              onStartStudyWordbank();
            }}
            disabled={counts.active === 0}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors ${
              counts.active > 0
                ? 'bg-zinc-900 hover:bg-zinc-800 text-white cursor-pointer'
                : 'bg-stone-200 text-stone-400 cursor-not-allowed'
            }`}
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Study active ({counts.active})</span>
          </button>
        </div>
      </div>

      {/* Priority Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {(
          [
            { key: 'high', label: 'High Priority', count: counts.high, sub: 'Most frequent' },
            { key: 'priority', label: 'Priority', count: counts.priority, sub: 'Frequent' },
            { key: 'regular', label: 'Regular', count: counts.regular, sub: 'Standard' },
            { key: 'low', label: 'Low Priority', count: counts.low, sub: 'Occasional' },
            { key: 'hidden', label: 'Hidden', count: counts.hidden, sub: 'Mastered only' },
          ] as Array<{ key: WordPriority; label: string; count: number; sub: string }>
        ).map((item) => {
          const active = filter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(active ? 'active' : item.key)}
              className={`vm-card rounded-xl p-4 text-left transition-colors cursor-pointer ${
                active ? 'border-zinc-900 ring-1 ring-zinc-900' : 'hover:border-stone-300'
              }`}
            >
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                {item.label}
              </div>
              <div className="font-mono text-2xl font-bold text-zinc-950 mt-1 tabular-nums">
                {item.count}
              </div>
              <div className="text-[11px] text-stone-400 mt-0.5">{item.sub}</div>
            </button>
          );
        })}
      </div>

      {/* Filter Bar & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#f0ede6] rounded-lg overflow-x-auto">
          {[
            { id: 'active' as const, label: `All Active (${counts.active})` },
            { id: 'high' as const, label: `High (${counts.high})` },
            { id: 'priority' as const, label: `Priority (${counts.priority})` },
            { id: 'regular' as const, label: `Regular (${counts.regular})` },
            { id: 'low' as const, label: `Low (${counts.low})` },
            { id: 'hidden' as const, label: `Hidden (${counts.hidden})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-stone-600 hover:text-zinc-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[240px]">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter your Wordbank..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#dedad0] bg-white text-sm text-zinc-900 placeholder:text-stone-400 focus:border-zinc-900 outline-none"
          />
        </div>
      </div>

      {/* Empty States */}
      {allBankWords.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-[#d8d4cb] p-12 text-center space-y-3">
          <div className="w-11 h-11 rounded-xl bg-[#f3f1ec] border border-[#e6e3dc] mx-auto flex items-center justify-center">
            <BookOpen className="w-5 h-5 text-stone-600" strokeWidth={1.75} />
          </div>
          <h2 className="font-serif text-xl font-medium text-zinc-950">
            Your Wordbank is empty
          </h2>
          <p className="text-sm text-stone-500 max-w-md mx-auto leading-relaxed">
            Decks are collections you pull words from. Add any deck or individual word to your Wordbank to start tracking priority and long-term mastery.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add your own word</span>
            </button>
            {APP_CONFIG.showDecksTab && (
              <button
                type="button"
                onClick={onGoToDecks}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-white hover:bg-stone-50 text-zinc-800 border border-[#dedad0] text-xs font-semibold cursor-pointer transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Browse decks</span>
              </button>
            )}
          </div>
        </div>
      ) : filteredWords.length === 0 ? (
        <div className="rounded-xl bg-white border border-dashed border-[#d8d4cb] p-10 text-center space-y-2">
          <p className="text-sm font-medium text-zinc-800">
            {filter === 'hidden'
              ? 'No mastered hidden words yet.'
              : 'No words match this filter.'}
          </p>
          {filter === 'hidden' && (
            <p className="text-xs text-stone-500 max-w-sm mx-auto">
              Words automatically move to Hidden (extremely low priority) after you master them across multiple spaced reviews over time.
            </p>
          )}
        </div>
      ) : (
        <div className="vm-card rounded-xl divide-y divide-[#eceae3] overflow-hidden">
          {filteredWords.map((word) => {
            const priority = getWordPriority(profile, word.id);
            const progress = getWordProgress(profile, word.id);
            const readiness = getMasteryReadiness(progress);
            const isMastered =
              profile.wordsMastered.includes(word.id) || progress.stage >= 4;

            return (
              <div
                key={word.id}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#faf9f6]/60 transition-colors"
              >
                {/* Word Info */}
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif text-lg font-medium text-zinc-950">
                      {word.word}
                    </span>
                    <button
                      type="button"
                      onClick={() => speakWord(word.word)}
                      className="p-1 text-stone-400 hover:text-[#0088cc] cursor-pointer"
                      title="Pronounce"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
                      {word.partOfSpeech}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${PRIORITY_BADGE[priority]}`}
                    >
                      {PRIORITY_META[priority].shortLabel}
                    </span>
                    {priority === 'hidden' && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-stone-400">
                        <EyeOff className="w-3 h-3" />
                        Extremely low
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-600 line-clamp-1">{word.definition}</p>
                  {word.synonyms.length > 0 && (
                    <p className="text-[11px] text-[#0088cc]">
                      {word.synonyms.slice(0, 4).join(', ')}
                    </p>
                  )}
                </div>

                {/* Mastery Progress (Spaced Repetition) */}
                <div className="flex items-center gap-4 shrink-0">
                  <div className="min-w-[116px]">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4].map((step) => (
                        <span
                          key={step}
                          className={`w-2 h-2 rounded-full ${
                            progress.stage >= step ? 'bg-[#0088cc]' : 'bg-stone-200'
                          }`}
                        />
                      ))}
                      <span className="ml-1.5 text-[11px] font-medium text-zinc-700">
                        {MASTERY_STAGE_LABELS[progress.stage] || 'New'}
                      </span>
                    </div>
                    <div className="font-mono text-[10px] text-stone-400 mt-0.5 tabular-nums">
                      {progress.correctCount} right · {progress.wrongCount} miss · {readiness.label}
                    </div>
                  </div>

                  {/* Priority Selector */}
                  <div className="flex items-center gap-1.5">
                    {priority === 'hidden' ? (
                      <button
                        type="button"
                        onClick={() => {
                          onSetPriority(word.id, 'regular');
                          playSound('click', profile.soundEnabled);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white border border-[#dedad0] text-zinc-700 hover:bg-stone-50 cursor-pointer"
                        title="Move back into active rotation"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Restore</span>
                      </button>
                    ) : (
                      <select
                        aria-label={`Priority for ${word.word}`}
                        value={priority}
                        onChange={(e) => {
                          onSetPriority(word.id, e.target.value as WordPriority);
                          playSound('click', profile.soundEnabled);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-[#dedad0] bg-white text-xs font-medium text-zinc-800 focus:outline-none focus:border-zinc-900 cursor-pointer"
                      >
                        {MANUAL_PRIORITIES.map((p) => (
                          <option key={p} value={p}>
                            {PRIORITY_META[p].label}
                          </option>
                        ))}
                        {isMastered && (
                          <option value="hidden">Hidden (Mastered)</option>
                        )}
                      </select>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        onRemoveWord(word.id);
                        playSound('click', profile.soundEnabled);
                      }}
                      title="Remove from Wordbank"
                      className="p-1.5 rounded-lg text-stone-400 hover:text-[#dc352c] hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Custom Word Modal */}
      {isAddModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/45"
          onClick={() => setIsAddModalOpen(false)}
        >
          <form
            onSubmit={handleSubmitCustomWord}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-[#e6e3dc] rounded-2xl shadow-xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#eceae3]">
              <div>
                <h2 className="font-serif text-xl font-medium text-zinc-950">
                  Add a word
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Create your own entry directly in your Wordbank.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 rounded-md text-stone-400 hover:text-zinc-900 hover:bg-stone-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">Word or term</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newWord}
                    onChange={(e) => {
                      setNewWord(e.target.value);
                      if (lookupStatus) setLookupStatus(null);
                      if (duplicateError) setDuplicateError(null);
                    }}
                    placeholder="e.g. ephemeral"
                    required
                    autoFocus
                    className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-[#dedad0] text-sm text-zinc-900 placeholder:text-stone-400 focus:outline-none focus:border-zinc-900"
                  />
                  <button
                    type="button"
                    onClick={handleAutoFillWord}
                    disabled={isLookingUp || !newWord.trim()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#dedad0] bg-[#f5f3ee] hover:bg-[#eceae3] text-xs font-semibold text-zinc-800 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                  >
                    {isLookingUp ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Looking up</span>
                      </>
                    ) : (
                      <span>Auto-fill</span>
                    )}
                  </button>
                </div>
                {duplicateError && (
                  <p className="text-[11px] font-medium text-[#dc352c]">{duplicateError}</p>
                )}
                {lookupStatus && !duplicateError && (
                  <p className="text-[11px] text-stone-500">{lookupStatus}</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">Definition</label>
                <textarea
                  value={newDef}
                  onChange={(e) => setNewDef(e.target.value)}
                  placeholder="Lasting for a very short time."
                  required
                  rows={2}
                  className="w-full px-3 py-2 rounded-lg border border-[#dedad0] text-sm text-zinc-900 placeholder:text-stone-400 focus:outline-none focus:border-zinc-900 resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">Part of speech</label>
                  <select
                    value={newPos}
                    onChange={(e) => setNewPos(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#dedad0] bg-white text-sm text-zinc-900 focus:outline-none focus:border-zinc-900 cursor-pointer"
                  >
                    <option value="noun">noun</option>
                    <option value="verb">verb</option>
                    <option value="adj">adj</option>
                    <option value="adv">adv</option>
                    <option value="phrase/Q&A">phrase/Q&amp;A</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">Initial priority</label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as WordPriority)}
                    className="w-full px-3 py-2 rounded-lg border border-[#dedad0] bg-white text-sm text-zinc-900 focus:outline-none focus:border-zinc-900 cursor-pointer"
                  >
                    {MANUAL_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {PRIORITY_META[p].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">
                  Synonyms <span className="text-stone-400 font-normal">(optional, comma-separated)</span>
                </label>
                <input
                  type="text"
                  value={newSynonyms}
                  onChange={(e) => setNewSynonyms(e.target.value)}
                  placeholder="fleeting, brief, transient"
                  className="w-full px-3 py-2 rounded-lg border border-[#dedad0] text-sm text-zinc-900 placeholder:text-stone-400 focus:outline-none focus:border-zinc-900"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">
                  Example sentence <span className="text-stone-400 font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={newExample}
                  onChange={(e) => setNewExample(e.target.value)}
                  placeholder="Morning fog is ephemeral once the sun rises."
                  className="w-full px-3 py-2 rounded-lg border border-[#dedad0] text-sm text-zinc-900 placeholder:text-stone-400 focus:outline-none focus:border-zinc-900"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#eceae3]">
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 cursor-pointer"
              >
                Add to Wordbank
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
