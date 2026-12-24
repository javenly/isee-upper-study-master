'use client';

import React, { useState, useEffect } from 'react';
import { VocabSet, VocabWord, UserProfile } from '@/lib/types';
import { Clock, Zap, HelpCircle, Trophy, CheckCircle2, XCircle, Play, Volume2 } from 'lucide-react';
import { playSound, triggerHaptic, speakWord } from '@/lib/audio';
import confetti from 'canvas-confetti';

interface SpeedShowdownGameProps {
  allSets: VocabSet[];
  profile: UserProfile;
  onUpdatePoints: (xp: number, gems?: number) => void;
  onRecordHighScore: (score: number) => void;
  onBack: () => void;
  initialSetId?: string;
}

interface Question {
  word: VocabWord;
  correctSynonym: string;
  choices: string[];
}

export const SpeedShowdownGame: React.FC<SpeedShowdownGameProps> = ({
  allSets,
  profile,
  onUpdatePoints,
  onRecordHighScore,
  onBack,
  initialSetId,
}) => {
  const defaultSetId =
    initialSetId || (allSets.some((s) => s.id === 'wordbank') ? 'wordbank' : 'all');
  const [gameState, setGameState] = useState<'lobby' | 'playing' | 'gameover'>('lobby');
  const [selectedSetId, setSelectedSetId] = useState<string>(defaultSetId);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(15);
  const [usedFiftyFifty, setUsedFiftyFifty] = useState(false);
  const [hiddenChoices, setHiddenChoices] = useState<string[]>([]);

  const pool = React.useMemo(() => {
    let list: VocabWord[] = [];
    if (selectedSetId === 'all') {
      allSets.forEach((s) => list.push(...s.words));
    } else {
      const found = allSets.find((s) => s.id === selectedSetId);
      list = found ? [...found.words] : allSets[0].words;
    }
    return list;
  }, [allSets, selectedSetId]);

  const initShowdown = () => {
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 10);
    const generatedQuestions: Question[] = shuffled.map((w) => {
      const correct = w.synonyms[0] || 'equivalent';
      // Pick 3 distractors
      const distractors: string[] = [];
      pool.forEach((other) => {
        if (other.id !== w.id && other.synonyms[0] && !distractors.includes(other.synonyms[0]) && !w.synonyms.includes(other.synonyms[0])) {
          distractors.push(other.synonyms[0]);
        }
      });
      const choices = [correct, ...distractors.slice(0, 3)].sort(() => Math.random() - 0.5);
      return {
        word: w,
        correctSynonym: correct,
        choices,
      };
    });

    setQuestions(generatedQuestions);
    setCurrentIdx(0);
    setSelectedAnswer(null);
    setScore(0);
    setTimeLeft(15);
    setUsedFiftyFifty(false);
    setHiddenChoices([]);
    setGameState('playing');
    playSound('click', profile.soundEnabled);
  };

  const currentQ = questions[currentIdx];

  const handleTimeOut = React.useCallback(() => {
    setSelectedAnswer('__TIMEOUT__');
    playSound('wrong', profile.soundEnabled);
    triggerHaptic(40);
  }, [profile.soundEnabled]);

  // 15-second per question countdown
  useEffect(() => {
    if (gameState !== 'playing' || selectedAnswer !== null) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleTimeOut();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [gameState, currentIdx, selectedAnswer, handleTimeOut]);

  const handleSelectAnswer = (choice: string) => {
    if (selectedAnswer !== null || !currentQ) return;

    setSelectedAnswer(choice);
    const isCorrect = choice === currentQ.correctSynonym;

    if (isCorrect) {
      playSound('correct', profile.soundEnabled);
      triggerHaptic(20);
      // Speed bonus: 10 + timeLeft
      const pts = 10 + timeLeft;
      setScore((s) => s + pts);
    } else {
      playSound('wrong', profile.soundEnabled);
      triggerHaptic(40);
    }
  };

  const handleFiftyFifty = () => {
    if (usedFiftyFifty || !currentQ || selectedAnswer !== null) return;
    setUsedFiftyFifty(true);
    playSound('click', profile.soundEnabled);

    // Pick 2 wrong choices to hide
    const wrongChoices = currentQ.choices.filter((c) => c !== currentQ.correctSynonym);
    const toHide = wrongChoices.slice(0, 2);
    setHiddenChoices(toHide);
  };

  const handleNextQuestion = () => {
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((i) => i + 1);
      setSelectedAnswer(null);
      setTimeLeft(15);
      setHiddenChoices([]);
    } else {
      // Completed game
      setGameState('gameover');
      playSound('win', profile.soundEnabled);
      onRecordHighScore(score);
      const xp = Math.floor(score / 3);
      onUpdatePoints(xp, 10);

      if (score > profile.highScores.showdown) {
        confetti({ particleCount: 70, spread: 80, origin: { y: 0.6 } });
      }
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-6">
      
      {/* Lobby State */}
      {gameState === 'lobby' && (
        <div className="rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl p-6 sm:p-10 space-y-6 text-center">
          <div className="flex items-center justify-between">
            <button
              onClick={onBack}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white"
            >
              ← Back to Games Hub
            </button>
            <div className="flex items-center gap-1 text-xs font-bold text-amber-500">
              <Trophy className="w-4 h-4" />
              <span>Record: {profile.highScores.showdown} pts</span>
            </div>
          </div>

          <div className="w-20 h-20 mx-auto rounded-3xl bg-gradient-to-tr from-sky-400 to-indigo-600 flex items-center justify-center text-white shadow-lg text-4xl">
            ⚡
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white">
              Speed Showdown
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
              10 rapid-fire exam synonym questions. 15 seconds per question with a 50/50 lifeline. Faster answers earn higher speed bonuses!
            </p>
          </div>

          <button
            onClick={initShowdown}
            className="w-full sm:w-auto px-10 py-4 rounded-2xl font-bold text-base text-white bg-zinc-900 hover:bg-zinc-800 transition-all active:scale-95 flex items-center justify-center gap-2 mx-auto cursor-pointer"
          >
            <Play className="w-5 h-5 fill-white" />
            <span>Play</span>
          </button>
        </div>
      )}

      {/* Playing Active Question */}
      {gameState === 'playing' && currentQ && (
        <div className="space-y-6">
          
          {/* Top HUD */}
          <div className="flex items-center justify-between p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                Question {currentIdx + 1} of 10
              </span>
            </div>

            {/* Countdown Ring */}
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-sm ${
              timeLeft <= 4 ? 'bg-red-100 text-red-600 animate-pulse' : 'bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-200'
            }`}>
              <Clock className="w-4 h-4" />
              <span className="tabular-nums font-mono text-base">{timeLeft}s</span>
            </div>

            <div className="text-right">
              <div className="text-xs text-slate-500">Score</div>
              <div className="text-xl font-black text-sky-500 tabular-nums">
                {score}
              </div>
            </div>
          </div>

          {/* Word Question Card */}
          <div className="rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl p-6 sm:p-8 text-center space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-sky-500 uppercase tracking-widest">
                Target Word
              </span>
              {!usedFiftyFifty && (
                <button
                  onClick={handleFiftyFifty}
                  disabled={selectedAnswer !== null}
                  className="px-3 py-1 rounded-lg text-xs font-bold text-amber-700 bg-amber-100 hover:bg-amber-200 transition-colors flex items-center gap-1"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>50 / 50 Lifeline</span>
                </button>
              )}
            </div>

            <div className="inline-flex items-center gap-3">
              <h2 className="text-3xl sm:text-5xl font-black text-slate-900 dark:text-white">
                {currentQ.word.word}
              </h2>
              <button
                onClick={() => speakWord(currentQ.word.word)}
                className="p-1.5 text-slate-400 hover:text-sky-500"
              >
                <Volume2 className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
              ({currentQ.word.partOfSpeech}) &quot;{currentQ.word.definition}&quot;
            </p>
          </div>

          {/* 4 Choices */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {currentQ.choices.map((choice, idx) => {
              if (hiddenChoices.includes(choice)) {
                return (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 opacity-30 text-center text-sm font-semibold text-slate-400"
                  >
                    (Eliminated)
                  </div>
                );
              }

              const isSelected = selectedAnswer === choice;
              const isCorrect = choice === currentQ.correctSynonym;

              let style = 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-sky-400';
              if (selectedAnswer !== null) {
                if (isCorrect) {
                  style = 'bg-emerald-500 border-emerald-600 text-white font-bold shadow-md';
                } else if (isSelected) {
                  style = 'bg-rose-500 border-rose-600 text-white font-bold';
                }
              }

              return (
                <button
                  key={idx}
                  onClick={() => handleSelectAnswer(choice)}
                  disabled={selectedAnswer !== null}
                  className={`p-4 sm:p-5 rounded-2xl border-2 font-bold text-base sm:text-lg transition-all duration-150 active:scale-95 text-center flex items-center justify-between ${style}`}
                >
                  <span className="mx-auto">{choice}</span>
                  {selectedAnswer !== null && isCorrect && (
                    <CheckCircle2 className="w-5 h-5 text-white ml-2" />
                  )}
                  {selectedAnswer !== null && isSelected && !isCorrect && (
                    <XCircle className="w-5 h-5 text-white ml-2" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Explanation & Next */}
          {selectedAnswer !== null && (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-left text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                Correct Synonym: <strong className="text-emerald-500">{currentQ.correctSynonym}</strong>
                <span className="block text-slate-500 text-xs mt-0.5">Example: &quot;{currentQ.word.example}&quot;</span>
              </div>
              <button
                onClick={handleNextQuestion}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl font-bold text-sm text-white bg-sky-500 hover:bg-sky-600 transition-colors shadow-sm shrink-0"
              >
                {currentIdx + 1 < questions.length ? 'Next Question →' : 'Finish Showdown'}
              </button>
            </div>
          )}

        </div>
      )}

      {/* Game Over Summary */}
      {gameState === 'gameover' && (
        <div className="rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xl p-6 sm:p-10 text-center space-y-6">
          <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center text-white shadow-xl text-3xl">
            ⚡
          </div>

          <div className="space-y-1">
            <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
              Showdown Complete!
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Exam-level speed test completed!
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 max-w-sm mx-auto p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-xs text-slate-500">Showdown Score</div>
              <div className="text-3xl font-black text-sky-500 tabular-nums">{score}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">XP Earned</div>
              <div className="text-3xl font-black text-emerald-500 tabular-nums">+{Math.floor(score / 3)}</div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center max-w-sm mx-auto">
            <button
              onClick={initShowdown}
              className="flex-1 py-3 px-6 rounded-xl font-bold text-sm text-white bg-sky-500 hover:bg-sky-600 transition-colors shadow-md"
            >
              Play Again
            </button>
            <button
              onClick={() => {
                setGameState('lobby');
                onBack();
              }}
              className="flex-1 py-3 px-6 rounded-xl font-bold text-sm text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 transition-colors"
            >
              Back to Hub
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
