'use client';

import React, { useState, useEffect, useRef } from 'react';
import { VocabSet, VocabWord, UserProfile } from '@/lib/types';
import { Clock, Flame, RotateCcw, Sparkles, Trophy, Zap } from 'lucide-react';
import { playSound, triggerHaptic } from '@/lib/audio';
import confetti from 'canvas-confetti';

interface TimedBlitzViewProps {
  initialSet: VocabSet;
  allSets: VocabSet[];
  profile: UserProfile;
  onUpdatePoints: (xp: number, gems?: number) => void;
  onRecordHighScore: (score: number) => void;
  onBack: () => void;
}

interface Question {
  targetWord: VocabWord;
  correctSynonym: string;
  choices: string[];
}

export const TimedBlitzView: React.FC<TimedBlitzViewProps> = ({
  initialSet,
  allSets,
  profile,
  onUpdatePoints,
  onRecordHighScore,
  onBack,
}) => {
  const [selectedSet, setSelectedSet] = useState<VocabSet>(initialSet);
  const [duration, setDuration] = useState<60 | 120>(60);
  const [gameState, setGameState] = useState<'lobby' | 'playing' | 'gameover'>('lobby');
  const [timeLeft, setTimeLeft] = useState<number>(60);
  const [score, setScore] = useState<number>(0);
  const [combo, setCombo] = useState<number>(0);
  const [maxCombo, setMaxCombo] = useState<number>(0);
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const finishGame = React.useCallback(() => {
    setGameState('gameover');
    playSound('win', profile.soundEnabled);
    onRecordHighScore(score);
    const earnedXP = Math.floor(score / 5);
    const earnedGems = Math.floor(score / 40);
    onUpdatePoints(earnedXP, earnedGems);

    if (score > profile.highScores.timedBlitz) {
      confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
    }
  }, [score, profile.soundEnabled, profile.highScores.timedBlitz, onRecordHighScore, onUpdatePoints]);

  // Generate a random pool of distractor words across all sets
  const generateDistractors = React.useCallback((excludeSynonyms: string[], count = 3): string[] => {
    const pool: string[] = [];
    allSets.forEach((s) => {
      s.words.forEach((w) => {
        w.synonyms.forEach((syn) => {
          if (!excludeSynonyms.includes(syn) && !pool.includes(syn)) {
            pool.push(syn);
          }
        });
      });
    });

    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, count);
  }, [allSets]);

  const createQuestion = React.useCallback((): Question | null => {
    if (!selectedSet.words.length) return null;
    const word = selectedSet.words[Math.floor(Math.random() * selectedSet.words.length)];
    const correctSyn = word.synonyms[Math.floor(Math.random() * word.synonyms.length)];
    const distractors = generateDistractors(word.synonyms, 3);
    const choices = [correctSyn, ...distractors].sort(() => Math.random() - 0.5);

    return {
      targetWord: word,
      correctSynonym: correctSyn,
      choices,
    };
  }, [selectedSet, generateDistractors]);

  const startGame = () => {
    setGameState('playing');
    setTimeLeft(duration);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setSelectedChoice(null);
    setIsCorrect(null);
    setCurrentQuestion(createQuestion());
    playSound('click', profile.soundEnabled);
  };

  // Timer loop
  useEffect(() => {
    if (gameState !== 'playing') return;

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          finishGame();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameState, finishGame]);

  const handleSelectChoice = (choice: string) => {
    if (!currentQuestion || selectedChoice !== null) return;

    setSelectedChoice(choice);
    const correct = choice === currentQuestion.correctSynonym;
    setIsCorrect(correct);

    if (correct) {
      playSound('correct', profile.soundEnabled);
      triggerHaptic(20);
      const newCombo = combo + 1;
      setCombo(newCombo);
      if (newCombo > maxCombo) setMaxCombo(newCombo);

      // Score formula: 10 * combo multiplier (up to 4x)
      const multiplier = Math.min(4, Math.floor(newCombo / 3) + 1);
      const earned = 10 * multiplier;
      setScore((prev) => prev + earned);
    } else {
      playSound('wrong', profile.soundEnabled);
      triggerHaptic(50);
      setCombo(0);
    }

    // Advance to next question after small delay
    setTimeout(() => {
      setSelectedChoice(null);
      setIsCorrect(null);
      setCurrentQuestion(createQuestion());
    }, 350);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 sm:py-10">
      
      {/* Lobby State */}
      {gameState === 'lobby' && (
        <div className="rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl p-6 sm:p-10 space-y-8">
          
          <div className="flex items-center justify-between">
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white"
            >
              ← Return to Decks
            </button>
            <div className="flex items-center gap-1 text-xs font-semibold text-amber-500">
              <Trophy className="w-4 h-4" />
              <span>Personal Best: {profile.highScores.timedBlitz} pts</span>
            </div>
          </div>

          <div className="text-center space-y-3">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60 flex items-center justify-center text-rose-500 shadow-sm">
              <Clock className="w-8 h-8" />
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
              Timed Synonym Blitz
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
              Match each prompt word to its exact synonym as quickly as possible. Keep your streak alive to trigger 2x, 3x, and 4x point multipliers!
            </p>
          </div>

          {/* Duration (always uses your Wordbank) */}
          <div className="max-w-xs mx-auto">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Duration
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDuration(60)}
                  className={`py-2.5 rounded-xl text-sm font-bold border transition-all ${
                    duration === 60
                      ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 shadow-xs'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  60 Seconds
                </button>
                <button
                  type="button"
                  onClick={() => setDuration(120)}
                  className={`py-2.5 rounded-xl text-sm font-bold border transition-all ${
                    duration === 120
                      ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 shadow-xs'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  120 Seconds
                </button>
              </div>
            </div>
          </div>

          <button
            onClick={startGame}
            className="w-full py-4 rounded-2xl font-bold text-base text-white bg-gradient-to-r from-rose-500 via-rose-600 to-red-600 hover:from-rose-600 hover:to-red-700 shadow-lg shadow-rose-500/25 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
          >
            <Zap className="w-5 h-5 fill-white" />
            <span>Start Blitz Challenge</span>
          </button>
        </div>
      )}

      {/* Active Playing State */}
      {gameState === 'playing' && currentQuestion && (
        <div className="space-y-6">
          
          {/* Top Hud */}
          <div className="flex items-center justify-between p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm">
            <div className="flex items-center gap-3">
              <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-sm ${
                timeLeft <= 10 ? 'bg-red-100 text-red-600 animate-pulse' : 'bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-200'
              }`}>
                <Clock className="w-4 h-4" />
                <span className="tabular-nums font-mono text-base">{timeLeft}s</span>
              </div>

              {combo > 1 && (
                <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 text-xs font-bold animate-bounce">
                  <Flame className="w-4 h-4 fill-amber-500" />
                  <span>{combo}x Streak!</span>
                </div>
              )}
            </div>

            <div className="text-right">
              <div className="text-xs text-slate-500">Score</div>
              <div className="text-xl sm:text-2xl font-black text-rose-500 tabular-nums">
                {score}
              </div>
            </div>
          </div>

          {/* Question Stage Card */}
          <div className="rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl p-8 text-center space-y-4">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-widest">
              Find the matching synonym for
            </div>

            <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 dark:text-white">
              {currentQuestion.targetWord.word}
            </h2>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
              ({currentQuestion.targetWord.partOfSpeech}) &quot;{currentQuestion.targetWord.definition}&quot;
            </p>
          </div>

          {/* 4 Choices Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {currentQuestion.choices.map((choice, idx) => {
              const isSelected = selectedChoice === choice;
              let btnStyle = 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-sky-400';

              if (selectedChoice !== null) {
                if (choice === currentQuestion.correctSynonym) {
                  btnStyle = 'bg-emerald-500 border-emerald-600 text-white shadow-md';
                } else if (isSelected) {
                  btnStyle = 'bg-rose-500 border-rose-600 text-white';
                }
              }

              return (
                <button
                  key={idx}
                  onClick={() => handleSelectChoice(choice)}
                  disabled={selectedChoice !== null}
                  className={`py-4 px-6 rounded-2xl border-2 font-bold text-base sm:text-lg transition-all duration-150 active:scale-95 text-center ${btnStyle}`}
                >
                  {choice}
                </button>
              );
            })}
          </div>

        </div>
      )}

      {/* Game Over Modal / Summary */}
      {gameState === 'gameover' && (
        <div className="rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xl p-6 sm:p-10 text-center space-y-6">
          <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-tr from-rose-500 to-amber-500 flex items-center justify-center text-white shadow-lg text-3xl">
            🏆
          </div>

          <div className="space-y-1">
            <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
              Blitz Completed!
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Great round! Here is your performance breakdown:
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800">
            <div>
              <div className="text-xs text-slate-500">Final Score</div>
              <div className="text-2xl sm:text-3xl font-black text-rose-500 tabular-nums">{score}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Max Combo</div>
              <div className="text-2xl sm:text-3xl font-black text-amber-500 tabular-nums">{maxCombo}x</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">XP Earned</div>
              <div className="text-2xl sm:text-3xl font-black text-sky-500 tabular-nums">+{Math.floor(score / 5)}</div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              onClick={startGame}
              className="flex-1 py-3.5 px-4 rounded-xl font-bold text-sm text-white bg-rose-500 hover:bg-rose-600 transition-colors shadow-md"
            >
              Play Again
            </button>
            <button
              onClick={() => {
                setGameState('lobby');
                onBack();
              }}
              className="flex-1 py-3.5 px-4 rounded-xl font-bold text-sm text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 transition-colors"
            >
              Done & Return
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
