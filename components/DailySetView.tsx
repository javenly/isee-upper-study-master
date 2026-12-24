'use client';

import React, { useState, useMemo } from 'react';
import { VocabSet, VocabWord, UserProfile } from '@/lib/types';
import { getTodayDateString } from '@/lib/storage';
import { Calendar, CheckCircle2, ChevronRight, Flame, Sparkles, Trophy, Volume2 } from 'lucide-react';
import { playSound, speakWord, triggerHaptic } from '@/lib/audio';
import confetti from 'canvas-confetti';

interface DailySetViewProps {
  allSets: VocabSet[];
  profile: UserProfile;
  onUpdatePoints: (xp: number, gems?: number) => void;
  onBack: () => void;
  onOpenStreakModal?: () => void;
}

export const DailySetView: React.FC<DailySetViewProps> = ({
  allSets,
  profile,
  onUpdatePoints,
  onBack,
  onOpenStreakModal,
}) => {
  const todayStr = getTodayDateString();
  const isAlreadyDoneToday = profile.lastStudyDate === todayStr;

  // Predictably select 10 words for today's date
  const dailyWords: VocabWord[] = useMemo(() => {
    const all: VocabWord[] = [];
    allSets.forEach((s) => all.push(...s.words));
    // Sort predictably by today's date hash
    let hash = 0;
    for (let i = 0; i < todayStr.length; i++) {
      hash = (hash << 5) - hash + todayStr.charCodeAt(i);
      hash |= 0;
    }
    const pseudoRandom = (seed: number) => {
      const x = Math.sin(seed++) * 10000;
      return x - Math.floor(x);
    };

    const shuffled = [...all].sort((a, b) => {
      const rA = pseudoRandom(hash + a.word.charCodeAt(0));
      const rB = pseudoRandom(hash + b.word.charCodeAt(0));
      return rA - rB;
    });

    return shuffled.slice(0, 15);
  }, [allSets, todayStr]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedSynonym, setSelectedSynonym] = useState<string | null>(null);
  const [isAnswerChecked, setIsAnswerChecked] = useState(false);
  const [score, setScore] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);

  const currentWord = dailyWords[currentIndex];

  // Generate 4 options for current word
  const choices = useMemo(() => {
    if (!currentWord) return [];
    const correct = currentWord.synonyms[0] || 'equivalent';
    const others: string[] = [];
    
    // Pick 3 distractors from other daily words
    dailyWords.forEach((w) => {
      if (w.id !== currentWord.id && w.synonyms[0] && !others.includes(w.synonyms[0])) {
        others.push(w.synonyms[0]);
      }
    });

    const rawList = [correct, ...others.slice(0, 3)];
    const offset = (currentWord.word.charCodeAt(0) + currentIndex) % rawList.length;
    return [...rawList.slice(offset), ...rawList.slice(0, offset)];
  }, [currentWord, dailyWords, currentIndex]);

  const handleSelectOption = (choice: string) => {
    if (isAnswerChecked) return;
    setSelectedSynonym(choice);
  };

  const handleConfirmAnswer = () => {
    if (!selectedSynonym || !currentWord || isAnswerChecked) return;

    const isCorrect = currentWord.synonyms.includes(selectedSynonym);
    setIsAnswerChecked(true);

    if (isCorrect) {
      playSound('correct', profile.soundEnabled);
      triggerHaptic(20);
      setScore((s) => s + 1);
    } else {
      playSound('wrong', profile.soundEnabled);
      triggerHaptic(40);
    }
  };

  const handleNextWord = () => {
    if (currentIndex + 1 < dailyWords.length) {
      setCurrentIndex((i) => i + 1);
      setSelectedSynonym(null);
      setIsAnswerChecked(false);
    } else {
      // Completed daily set!
      setIsCompleted(true);
      playSound('win', profile.soundEnabled);
      confetti({ particleCount: 75, spread: 80, origin: { y: 0.6 } });
      // Award 150 XP + 30 Gems for 15-word workout
      onUpdatePoints(150, 30);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 sm:py-10">
      
      {/* Top Breadcrumb */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white"
        >
          ← Return to Study Hub
        </button>
        <div className="flex items-center gap-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
          <Calendar className="w-4 h-4" />
          <span>{todayStr}</span>
        </div>
      </div>

      {!isCompleted ? (
        <div className="space-y-6">
          
          {/* Progress Header */}
          <div className="flex items-center justify-between p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider">
                Daily 15 Workout
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Word {currentIndex + 1} of {dailyWords.length}
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
              <span>Score:</span>
              <span className="text-emerald-500 font-extrabold">{score}</span>
              <span>/ {dailyWords.length}</span>
            </div>
          </div>

          {/* Word Question Card */}
          {currentWord && (
            <div className="rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl p-6 sm:p-10 space-y-6">
              
              <div className="text-center space-y-3">
                <div className="inline-flex items-center gap-2">
                  <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
                    {currentWord.word}
                  </h2>
                  <button
                    onClick={() => speakWord(currentWord.word)}
                    className="p-2 rounded-full bg-sky-50 dark:bg-sky-950 text-sky-600 hover:scale-110 transition-transform"
                    title="Pronounce"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-widest">
                  Part of Speech: {currentWord.partOfSpeech}
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
                  &quot;{currentWord.definition}&quot;
                </p>
              </div>

              {/* Choices */}
              <div className="space-y-3">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Which word is an exact synonym?
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {choices.map((choice, idx) => {
                    const isSelected = selectedSynonym === choice;
                    const isCorrect = currentWord.synonyms.includes(choice);

                    let style = 'bg-slate-50 dark:bg-slate-700/60 border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-100 hover:border-sky-400';
                    if (isSelected && !isAnswerChecked) {
                      style = 'border-sky-500 bg-sky-50 dark:bg-sky-950/70 text-sky-600 dark:text-sky-300 font-bold';
                    } else if (isAnswerChecked) {
                      if (isCorrect) {
                        style = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 font-bold';
                      } else if (isSelected && !isCorrect) {
                        style = 'border-rose-500 bg-rose-50 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 font-bold';
                      }
                    }

                    return (
                      <button
                        key={idx}
                        onClick={() => handleSelectOption(choice)}
                        disabled={isAnswerChecked}
                        className={`p-4 rounded-xl border-2 text-left font-semibold text-sm transition-all duration-150 active:scale-95 flex items-center justify-between ${style}`}
                      >
                        <span>{choice}</span>
                        {isAnswerChecked && isCorrect && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* In context sentence clue if checked */}
              {isAnswerChecked && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800 space-y-1">
                  <div className="text-xs font-semibold text-slate-500">Sentence in Context:</div>
                  <div className="text-sm italic text-slate-700 dark:text-slate-300">
                    &quot;{currentWord.example}&quot;
                  </div>
                  <div className="text-xs text-sky-600 dark:text-sky-400 font-medium pt-1">
                    All Synonyms: {currentWord.synonyms.join(', ')}
                  </div>
                </div>
              )}

              {/* Bottom Submit / Next CTA */}
              <div className="pt-2">
                {!isAnswerChecked ? (
                  <button
                    onClick={handleConfirmAnswer}
                    disabled={!selectedSynonym}
                    className={`w-full py-3.5 rounded-xl font-bold text-sm text-white transition-all ${
                      selectedSynonym
                        ? 'bg-sky-500 hover:bg-sky-600 shadow-md shadow-sky-500/20 active:scale-95'
                        : 'bg-slate-300 dark:bg-slate-700 cursor-not-allowed'
                    }`}
                  >
                    Check Answer
                  </button>
                ) : (
                  <button
                    onClick={handleNextWord}
                    className="w-full py-3.5 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 shadow-md shadow-emerald-500/20 transition-all active:scale-95 flex items-center justify-center gap-2"
                  >
                    <span>{currentIndex + 1 < dailyWords.length ? 'Next Word' : 'Complete Daily Set'}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </div>

            </div>
          )}

        </div>
      ) : (
        /* Completion Card */
        <div className="rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xl p-6 sm:p-10 text-center space-y-6">
          <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-tr from-amber-400 to-rose-500 flex items-center justify-center text-white shadow-xl text-3xl">
            🎉
          </div>

          <div className="space-y-1">
            <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
              Daily Set Complete!
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              You scored <strong className="text-emerald-500">{score} out of {dailyWords.length}</strong>.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/60 max-w-sm mx-auto space-y-2">
            <div className="flex items-center justify-center gap-2 text-sm font-bold text-amber-700 dark:text-amber-400">
              <Flame className="w-5 h-5 fill-amber-500" />
              <span>Streak Maintained: {profile.streakDays} Days!</span>
            </div>
            <div className="text-xs text-amber-800 dark:text-amber-300">
              +150 XP & +30 Gems awarded to your profile!
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={() => {
                playSound('click', profile.soundEnabled);
                onOpenStreakModal?.();
              }}
              className="w-full sm:w-auto px-6 py-3.5 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-600 hover:to-rose-600 transition-all shadow-md flex items-center justify-center gap-2"
            >
              <Flame className="w-4 h-4 fill-white" />
              <span>View Streak &amp; Weekly Bonuses</span>
            </button>

            <button
              onClick={onBack}
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl font-bold text-sm text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
