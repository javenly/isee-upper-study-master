'use client';

import React, { useState, useEffect, useRef } from 'react';
import { VocabSet, VocabWord, UserProfile, WordPriority } from '@/lib/types';
import {
  buildWeightedQueue,
  getWordbankWords,
  getWordPriority,
  getWordProgress,
  getMasteryReadiness,
  MANUAL_PRIORITIES,
  MASTERY_STAGE_LABELS,
  PRIORITY_META,
} from '@/lib/wordbank';
import {
  Volume2,
  RotateCcw,
  Check,
  X,
  Clock,
  Calendar,
  Shuffle,
  Play,
  ArrowRight,
  BookOpen,
  ArrowLeftRight,
  ArrowUpDown,
  Flame,
  Plus,
} from 'lucide-react';
import { playSound, speakWord, triggerHaptic } from '@/lib/audio';
import { APP_CONFIG } from '@/lib/app-config';
import { StudyModePickerModal, StudyModeChoice } from './StudyModePickerModal';
import confetti from 'canvas-confetti';

interface StudyMasterViewProps {
  allSets: VocabSet[];
  profile: UserProfile;
  onUpdatePoints: (xp: number, gems?: number) => void;
  onMarkWord: (wordId: string, status: 'mastered' | 'review') => void;
  onStartTimedBlitz: (set: VocabSet) => void;
  onStartDailySet: () => void;
  onOpenStreakModal?: () => void;
  onAddWordsToWordbank: (wordIds: string[], priority?: WordPriority) => void;
  onSetWordPriority: (wordId: string, priority: WordPriority) => void;
  onOpenWordbank: () => void;
  onLaunchGameMode?: (game: 'pop' | 'tiles' | 'detective' | 'showdown', setId: string) => void;
  autoStartWordbankKey?: number;
}

export const StudyMasterView: React.FC<StudyMasterViewProps> = ({
  allSets,
  profile,
  onUpdatePoints,
  onMarkWord,
  onStartTimedBlitz,
  onStartDailySet,
  onOpenStreakModal,
  onAddWordsToWordbank,
  onSetWordPriority,
  onOpenWordbank,
  onLaunchGameMode,
  autoStartWordbankKey,
}) => {
  const [isStudyActive, setIsStudyActive] = useState(false);
  const [selectedSetId, setSelectedSetId] = useState<string>('all');
  const [activeWordsQueue, setActiveWordsQueue] = useState<VocabWord[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(false);
  const [sessionMasteredCount, setSessionMasteredCount] = useState(0);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [studySwapped, setStudySwapped] = useState(false);
  const [isOrderReversed, setIsOrderReversed] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<{
    setId: string;
    title: string;
    wordCount: number;
  } | null>(null);

  const openModePicker = (setId: string) => {
    const words = getWordsForSelection(setId);
    if (words.length === 0) return;
    let title = 'All Words';
    if (setId === 'wordbank') {
      title = 'Your Wordbank';
    } else if (setId !== 'all') {
      const found = allSets.find((s) => s.id === setId);
      title = found?.title || 'Selected Deck';
    }
    setPickerTarget({ setId, title, wordCount: words.length });
    playSound('click', profile.soundEnabled);
  };

  const handleSelectPickerMode = (mode: StudyModeChoice) => {
    if (!pickerTarget) return;
    const { setId } = pickerTarget;
    setPickerTarget(null);

    if (mode === 'flashcards') {
      handleStartStudy(setId);
      return;
    }

    if (mode === 'blitz') {
      const found =
        setId === 'wordbank'
          ? {
              id: 'wordbank',
              title: 'Your Wordbank',
              subtitle: 'Active study words',
              category: 'custom' as const,
              categoryLabel: 'Wordbank',
              description: 'Words from your Wordbank.',
              badgeColor: 'cyan' as const,
              words: getWordsForSelection('wordbank'),
            }
          : allSets.find((s) => s.id === setId) || allSets[0];
      if (found) onStartTimedBlitz(found);
      return;
    }

    onLaunchGameMode?.(mode, setId);
  };

  const getWordsForSelection = (setId: string): VocabWord[] => {
    if (setId === 'wordbank') {
      return getWordbankWords(profile, allSets);
    }
    if (setId === 'all') {
      const bank = getWordbankWords(profile, allSets);
      if (bank.length > 0) return bank;
      const all: VocabWord[] = [];
      allSets.forEach((s) => all.push(...s.words));
      const map = new Map<string, VocabWord>();
      all.forEach((w) => map.set(w.word.toLowerCase(), w));
      return Array.from(map.values());
    }
    const found = allSets.find((s) => s.id === setId);
    return found ? [...found.words] : [];
  };

  const handleStartStudy = (setId = selectedSetId) => {
    setSelectedSetId(setId);
    const words = getWordsForSelection(setId);
    if (words.length === 0) return;
    // Priority-weighted queue automatically excludes Hidden (Mastered) words!
    const weightedQueue = buildWeightedQueue(words, profile, false);
    const baseQueue = weightedQueue.length > 0 ? weightedQueue : [...words];
    const finalQueue = isOrderReversed ? [...baseQueue].reverse() : baseQueue;
    setActiveWordsQueue(finalQueue);
    setCurrentIndex(0);
    setIsFlipped(false);
    setIsUnlocked(false);
    setSessionMasteredCount(0);
    setIsStudyActive(true);
    playSound('click', profile.soundEnabled);
  };

  const lastAutoKeyRef = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (autoStartWordbankKey && autoStartWordbankKey !== lastAutoKeyRef.current) {
      lastAutoKeyRef.current = autoStartWordbankKey;
      const bank = getWordbankWords(profile, allSets);
      const weighted = buildWeightedQueue(bank, profile, false);
      if (weighted.length > 0) {
        requestAnimationFrame(() => {
          setSelectedSetId('wordbank');
          setActiveWordsQueue(weighted);
          setCurrentIndex(0);
          setIsFlipped(false);
          setIsUnlocked(false);
          setSessionMasteredCount(0);
          setIsStudyActive(true);
        });
      }
    }
  }, [autoStartWordbankKey, profile, allSets]);

  const handleToggleSwap = () => {
    setStudySwapped((prev) => !prev);
    setIsFlipped(false);
    playSound('click', profile.soundEnabled);
  };

  const handleToggleReverse = () => {
    setIsOrderReversed((prev) => !prev);
    setActiveWordsQueue((prev) => [...prev].reverse());
    setCurrentIndex(0);
    setIsFlipped(false);
    playSound('click', profile.soundEnabled);
  };

  const currentWord: VocabWord | undefined = activeWordsQueue[currentIndex];

  useEffect(() => {
    if (!isStudyActive) return;
    const timer = setTimeout(() => {
      setIsUnlocked(true);
    }, 1000);
    return () => clearTimeout(timer);
  }, [isStudyActive, currentIndex]);

  const handleFlip = () => {
    setIsFlipped(!isFlipped);
    playSound('click', profile.soundEnabled);
  };

  const handleMastered = () => {
    if (!currentWord || !isUnlocked) return;
    playSound('correct', profile.soundEnabled);
    triggerHaptic(25);
    const prevStage = getWordProgress(profile, currentWord.id).stage;
    onMarkWord(currentWord.id, 'mastered');

    const earnedXp = prevStage >= 3 ? 5 : 2;
    onUpdatePoints(earnedXp);
    setSessionMasteredCount((prev) => prev + 1);

    if (prevStage >= 3) {
      confetti({ particleCount: 30, spread: 55, origin: { y: 0.7 } });
    }

    advanceNext();
  };

  const handleNeedReview = () => {
    if (!currentWord) return;
    playSound('wrong', profile.soundEnabled);
    triggerHaptic(40);
    onMarkWord(currentWord.id, 'review');
    setIsUnlocked(false);
    setTimeout(() => setIsUnlocked(true), 1000);
    const remaining = [...activeWordsQueue];
    remaining.splice(currentIndex, 1);
    const insertAt = Math.min(currentIndex + 4, remaining.length);
    remaining.splice(insertAt, 0, currentWord);
    setActiveWordsQueue(remaining);
    setIsFlipped(false);
  };

  const advanceNext = () => {
    setIsFlipped(false);
    setIsUnlocked(false);
    if (currentIndex + 1 < activeWordsQueue.length) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      const refreshed = [...activeWordsQueue].sort(() => Math.random() - 0.5);
      setActiveWordsQueue(refreshed);
      setCurrentIndex(0);
    }
  };

  const handleMasteredRef = useRef(handleMastered);
  const handleNeedReviewRef = useRef(handleNeedReview);
  const advanceNextRef = useRef(advanceNext);
  const isUnlockedRef = useRef(isUnlocked);

  useEffect(() => {
    handleMasteredRef.current = handleMastered;
    handleNeedReviewRef.current = handleNeedReview;
    advanceNextRef.current = advanceNext;
    isUnlockedRef.current = isUnlocked;
  });

  useEffect(() => {
    if (!isStudyActive) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((f) => !f);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        if (isUnlockedRef.current) {
          handleMasteredRef.current();
        }
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleNeedReviewRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isStudyActive]);

  useEffect(() => {
    if (!isStudyActive || !autoAdvance || !isFlipped) return;
    const timer = setTimeout(() => {
      advanceNextRef.current();
    }, 4500);
    return () => clearTimeout(timer);
  }, [isStudyActive, autoAdvance, isFlipped, currentIndex]);

  // -------------------------------------------------------------
  // ACTIVE FLASHCARD SESSION
  // -------------------------------------------------------------
  if (isStudyActive && currentWord) {
    const progress = getWordProgress(profile, currentWord.id);
    const masteryStage = progress.stage;
    const readiness = getMasteryReadiness(progress);
    const currentPriority = getWordPriority(profile, currentWord.id);
    const isMastered = profile.wordsMastered.includes(currentWord.id) || masteryStage >= 4;
    const frontText = studySwapped ? currentWord.definition : currentWord.word;

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
        {/* Session Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setIsStudyActive(false);
              playSound('click', profile.soundEnabled);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-stone-600 hover:text-zinc-900 bg-white border border-[#e6e3dc] hover:border-stone-300 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Back to Study</span>
          </button>

          <div className="text-xs text-stone-500 font-mono tabular-nums">
            {currentIndex + 1} / {activeWordsQueue.length} ·{' '}
            <span className="text-zinc-800 font-semibold">{sessionMasteredCount} reviewed</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleSwap}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                studySwapped
                  ? 'bg-zinc-900 text-white border-zinc-900'
                  : 'bg-white text-stone-600 border-[#e6e3dc] hover:text-zinc-900'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>{studySwapped ? 'A → Q' : 'Q → A'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleReverse}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                isOrderReversed
                  ? 'bg-zinc-900 text-white border-zinc-900'
                  : 'bg-white text-stone-600 border-[#e6e3dc] hover:text-zinc-900'
              }`}
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>{isOrderReversed ? 'Reversed' : 'Order'}</span>
            </button>

            <button
              type="button"
              onClick={() => setAutoAdvance(!autoAdvance)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                autoAdvance
                  ? 'bg-[#0088cc] text-white border-[#0088cc]'
                  : 'bg-white text-stone-600 border-[#e6e3dc] hover:text-zinc-900'
              }`}
            >
              Auto: {autoAdvance ? 'On' : 'Off'}
            </button>

            <button
              type="button"
              onClick={() => {
                const shuffled = [...activeWordsQueue].sort(() => Math.random() - 0.5);
                setActiveWordsQueue(shuffled);
                setCurrentIndex(0);
                setIsFlipped(false);
              }}
              title="Shuffle deck"
              className="p-1.5 rounded-lg bg-white border border-[#e6e3dc] text-stone-600 hover:text-zinc-900 transition-colors cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Tactile Paper Flashcard */}
        <div
          onClick={handleFlip}
          className="vm-flashcard min-h-[370px] sm:min-h-[420px] rounded-2xl p-6 sm:p-10 cursor-pointer select-none flex flex-col justify-between transition-colors hover:border-stone-400"
        >
          {/* Card Header */}
          <div className="flex items-center justify-between text-xs text-stone-500">
            <div className="flex items-center gap-2">
              <span className="font-mono uppercase tracking-wider text-[11px] font-semibold text-[#0088cc]">
                {studySwapped ? 'Prompt' : currentWord.partOfSpeech}
              </span>
              {isOrderReversed && (
                <span className="px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 text-[10px] font-medium">
                  Reversed
                </span>
              )}
            </div>

            {/* 4-dot Spaced Mastery Meter + Inline Priority Control */}
            <div className="flex flex-wrap items-center gap-2.5" onClick={(e) => e.stopPropagation()}>
              <select
                aria-label="Word priority"
                value={currentPriority}
                onChange={(e) => {
                  onSetWordPriority(currentWord.id, e.target.value as WordPriority);
                  playSound('click', profile.soundEnabled);
                }}
                className="px-2 py-0.5 rounded-md border border-[#dedad0] bg-white text-[11px] font-medium text-zinc-700 focus:outline-none focus:border-zinc-900 cursor-pointer"
              >
                {MANUAL_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_META[p].shortLabel}
                  </option>
                ))}
                {isMastered && <option value="hidden">Hidden</option>}
              </select>

              <div className="flex items-center gap-1.5" title={readiness.label}>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4].map((step) => (
                    <span
                      key={step}
                      className={`w-2 h-2 rounded-full ${
                        masteryStage >= step ? 'bg-[#0088cc]' : 'bg-stone-200'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-[11px] font-medium text-stone-500">
                  {MASTERY_STAGE_LABELS[masteryStage] || 'New'}
                </span>
              </div>
            </div>
          </div>

          {/* Card Body */}
          <div className="my-auto py-8 text-center">
            {!isFlipped ? (
              <div className="space-y-5">
                <div className="inline-flex items-center justify-center gap-3 max-w-2xl mx-auto">
                  <h2
                    className={`font-serif font-medium text-zinc-950 tracking-tight ${
                      frontText.length > 35
                        ? 'text-2xl sm:text-3xl leading-snug'
                        : frontText.length > 18
                        ? 'text-3xl sm:text-4xl leading-tight'
                        : 'text-4xl sm:text-6xl'
                    }`}
                  >
                    {frontText}
                  </h2>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakWord(frontText);
                      triggerHaptic(15);
                    }}
                    title="Pronounce"
                    className="p-2 rounded-full bg-[#f3f1ec] text-stone-600 hover:text-[#0088cc] hover:bg-sky-50 transition-colors shrink-0 cursor-pointer"
                  >
                    <Volume2 className="w-5 h-5" strokeWidth={1.75} />
                  </button>
                </div>

                <p className="text-xs text-stone-400">
                  Click card or press <kbd className="px-1.5 py-0.5 rounded border border-stone-200 bg-stone-50 font-mono text-[11px] text-stone-600">Space</kbd> to flip
                </p>
              </div>
            ) : (
              <div className="space-y-5 text-left max-w-xl mx-auto">
                <div className="flex items-center justify-between border-b border-[#eceae3] pb-3 gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`font-serif font-semibold text-zinc-950 ${
                        frontText.length > 30 ? 'text-xl' : 'text-2xl sm:text-3xl'
                      }`}
                    >
                      {frontText}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakWord(studySwapped ? currentWord.word : currentWord.definition);
                      }}
                      className="p-1.5 rounded-full bg-[#f3f1ec] text-stone-600 hover:text-[#0088cc] transition-colors shrink-0 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#f3f1ec] text-stone-600 shrink-0">
                    {studySwapped
                      ? 'Term'
                      : currentWord.partOfSpeech === 'phrase/Q&A'
                      ? 'Q&A'
                      : currentWord.partOfSpeech}
                  </span>
                </div>

                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 mb-1">
                    {studySwapped
                      ? 'Term'
                      : currentWord.partOfSpeech === 'phrase/Q&A'
                      ? 'Answer'
                      : 'Definition'}
                  </div>
                  <p className="text-base sm:text-lg text-zinc-800 leading-relaxed font-medium">
                    {studySwapped ? currentWord.word : currentWord.definition}
                  </p>
                </div>

                {currentWord.synonyms &&
                  currentWord.synonyms.length > 0 &&
                  currentWord.partOfSpeech !== 'phrase/Q&A' && (
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 mb-1.5">
                        Synonyms
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {currentWord.synonyms.map((syn, idx) => (
                          <span
                            key={idx}
                            className="px-2.5 py-1 rounded-md bg-[#f3f1ec] text-zinc-800 font-medium text-sm border border-[#e6e3dc]"
                          >
                            {syn}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                {currentWord.antonyms && currentWord.antonyms.length > 0 && (
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 mb-1">
                      Antonyms
                    </div>
                    <p className="text-sm text-stone-600">{currentWord.antonyms.join(', ')}</p>
                  </div>
                )}

                {currentWord.example && currentWord.example !== currentWord.definition && (
                  <div className="pl-3.5 border-l-2 border-[#0088cc]/40 py-0.5">
                    <p className="font-serif italic text-sm sm:text-base text-stone-600 leading-relaxed">
                      &ldquo;{currentWord.example}&rdquo;
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Card Actions */}
          <div
            className="grid grid-cols-2 gap-3 pt-5 border-t border-[#eceae3]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={handleNeedReview}
              className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-semibold text-sm text-[#dc352c] bg-white hover:bg-red-50/70 border border-[#e6e3dc] hover:border-red-200 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Review again</span>
              <kbd className="hidden sm:inline font-mono text-[11px] text-stone-400 ml-1">←</kbd>
            </button>

            <button
              type="button"
              onClick={handleMastered}
              disabled={!isUnlocked}
              className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-semibold text-sm transition-colors ${
                !isUnlocked
                  ? 'bg-stone-100 text-stone-400 cursor-not-allowed border border-stone-200'
                  : 'text-white bg-zinc-900 hover:bg-zinc-800 cursor-pointer'
              }`}
            >
              <Check className="w-4 h-4" />
              <span>
                {!isUnlocked
                  ? 'Reading...'
                  : masteryStage >= 3
                  ? 'Got it (+5 xp)'
                  : 'Got it (+2 xp)'}
              </span>
              {isUnlocked && (
                <kbd className="hidden sm:inline font-mono text-[11px] text-stone-400 ml-1">→</kbd>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // EDITORIAL STUDY DASHBOARD
  // -------------------------------------------------------------
  const totalMastered = profile.wordsMastered.length;
  const totalAvailableWords = allSets.reduce((sum, s) => sum + s.words.length, 0);
  const overallPct =
    totalAvailableWords > 0 ? Math.round((totalMastered / totalAvailableWords) * 100) : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12">
      {/* Clean Editorial Masthead (no AI gradient blob box) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start border-b border-[#e6e3dc] pb-10">
        <div className="lg:col-span-8 space-y-5">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-stone-500">
            <span className="w-2 h-2 rounded-full bg-[#0088cc]" />
            <span>{APP_CONFIG.tagline}</span>
          </div>

          <h1 className="font-serif text-4xl sm:text-5xl font-medium tracking-tight text-zinc-950 leading-[1.08]">
            {APP_CONFIG.heroTitle}
          </h1>

          <p className="text-stone-600 text-base leading-relaxed max-w-xl">
            {APP_CONFIG.heroSubtitle}
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() =>
                openModePicker((profile.wordbankIds || []).length > 0 ? 'wordbank' : 'all')
              }
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg font-semibold text-sm text-white bg-zinc-900 hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>
                {(profile.wordbankIds || []).length > 0 ? 'Study Wordbank' : 'Start flashcards'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenWordbank}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg font-semibold text-sm text-zinc-800 bg-white hover:bg-stone-50 border border-[#dedad0] transition-colors cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-[#0088cc]" />
              <span>Wordbank ({(profile.wordbankIds || []).length})</span>
            </button>

            <button
              type="button"
              onClick={onStartDailySet}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg font-semibold text-sm text-zinc-800 bg-white hover:bg-stone-50 border border-[#dedad0] transition-colors cursor-pointer"
            >
              <Calendar className="w-4 h-4 text-[#dc352c]" />
              <span>Daily 10</span>
            </button>
          </div>
        </div>

        {/* Right: Quiet Real Progress Ledger */}
        <div className="lg:col-span-4 vm-card rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Your Progress
            </span>
            <span className="font-mono text-xs text-stone-500">Lv. {profile.level}</span>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between">
              <span className="font-serif text-2xl font-medium text-zinc-950 tabular-nums">
                {totalMastered}
                <span className="text-sm font-sans text-stone-400 font-normal ml-1">
                  / {totalAvailableWords} mastered
                </span>
              </span>
              <span className="font-mono text-xs font-semibold text-[#0088cc]">{overallPct}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#f0ede6] overflow-hidden">
              <div
                className="h-full bg-[#0088cc] rounded-full transition-all duration-300"
                style={{ width: `${overallPct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#eceae3]">
            <div>
              <div className="text-[11px] text-stone-500">Current streak</div>
              <button
                type="button"
                onClick={() => onOpenStreakModal?.()}
                className="mt-0.5 inline-flex items-center gap-1 font-mono text-sm font-semibold text-zinc-900 hover:text-[#dc352c] transition-colors cursor-pointer"
              >
                <Flame className="w-3.5 h-3.5 text-[#dc352c]" />
                <span>{profile.streakDays} days</span>
              </button>
            </div>
            <div>
              <div className="text-[11px] text-stone-500">Blitz record</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-zinc-900">
                {profile.highScores.timedBlitz} pts
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Two Quick Practice Modes */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div
          onClick={onStartDailySet}
          className="vm-card-interactive rounded-xl p-5 cursor-pointer flex items-center justify-between gap-4 group"
        >
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0088cc]">
              <Calendar className="w-3.5 h-3.5" />
              <span>Daily workout</span>
            </div>
            <h2 className="text-lg font-semibold text-zinc-900">
              Today&apos;s 10-word synonym set
            </h2>
            <p className="text-xs text-stone-600 leading-relaxed">
              A 3-minute check-in to keep your {profile.streakDays}-day streak moving and earn +100 XP.
            </p>
          </div>
          <ArrowRight className="w-5 h-5 text-stone-400 group-hover:text-zinc-900 group-hover:translate-x-0.5 transition-all shrink-0" />
        </div>

        <div
          onClick={() => onStartTimedBlitz(allSets[0])}
          className="vm-card-interactive rounded-xl p-5 cursor-pointer flex items-center justify-between gap-4 group"
        >
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#dc352c]">
              <Clock className="w-3.5 h-3.5" />
              <span>Timed drill</span>
            </div>
            <h2 className="text-lg font-semibold text-zinc-900">
              60-second synonym blitz
            </h2>
            <p className="text-xs text-stone-600 leading-relaxed">
              Rapid-fire matching under a one-minute clock. Current best:{' '}
              <span className="font-mono font-semibold text-zinc-800">{profile.highScores.timedBlitz} pts</span>.
            </p>
          </div>
          <ArrowRight className="w-5 h-5 text-stone-400 group-hover:text-zinc-900 group-hover:translate-x-0.5 transition-all shrink-0" />
        </div>
      </section>

      <StudyModePickerModal
        isOpen={Boolean(pickerTarget)}
        setTitle={pickerTarget?.title || ''}
        wordCount={pickerTarget?.wordCount || 0}
        onClose={() => setPickerTarget(null)}
        onSelectMode={handleSelectPickerMode}
      />
    </div>
  );
};
