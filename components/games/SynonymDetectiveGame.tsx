'use client';

import React, { useState } from 'react';
import { VocabSet, VocabWord, UserProfile } from '@/lib/types';
import { Lightbulb, RotateCcw, Trophy, Check, ArrowRight, Play, Volume2 } from 'lucide-react';
import { playSound, triggerHaptic, speakWord } from '@/lib/audio';
import confetti from 'canvas-confetti';

interface SynonymDetectiveGameProps {
  allSets: VocabSet[];
  profile: UserProfile;
  onUpdatePoints: (xp: number, gems?: number) => void;
  onBack: () => void;
  initialSetId?: string;
}

export const SynonymDetectiveGame: React.FC<SynonymDetectiveGameProps> = ({
  allSets,
  profile,
  onUpdatePoints,
  onBack,
  initialSetId,
}) => {
  const defaultSetId =
    initialSetId || (allSets.some((s) => s.id === 'wordbank') ? 'wordbank' : 'all');
  const [gameState, setGameState] = useState<'lobby' | 'playing' | 'completed'>('lobby');
  const [selectedSetId, setSelectedSetId] = useState<string>(defaultSetId);
  const [wordsQueue, setWordsQueue] = useState<VocabWord[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [targetSynonym, setTargetSynonym] = useState('');
  const [scrambledLetters, setScrambledLetters] = useState<Array<{ id: number; char: string; used: boolean }>>([]);
  const [userLetters, setUserLetters] = useState<Array<{ id: number; char: string }>>([]);
  const [solvedCount, setSolvedCount] = useState(0);
  const [score, setScore] = useState(0);
  const [revealedHint, setRevealedHint] = useState(false);

  const currentWord = wordsQueue[currentIndex];

  const initGame = () => {
    let pool: VocabWord[] = [];
    if (selectedSetId === 'all') {
      allSets.forEach((s) => pool.push(...s.words));
    } else {
      const found = allSets.find((s) => s.id === selectedSetId);
      pool = found ? [...found.words] : allSets[0].words;
    }

    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    setWordsQueue(shuffled);
    setCurrentIndex(0);
    setSolvedCount(0);
    setScore(0);
    setupWord(shuffled[0]);
    setGameState('playing');
    playSound('click', profile.soundEnabled);
  };

  const setupWord = (word: VocabWord) => {
    // Pick the most suitable synonym (3 to 10 letters)
    const validSyns = word.synonyms.filter((s) => s.length >= 3 && s.length <= 12 && !s.includes(' '));
    const chosen = (validSyns[0] || word.synonyms[0] || 'clear').toUpperCase();
    setTargetSynonym(chosen);

    // Scramble letters
    const lettersArr = chosen.split('').map((char, idx) => ({ id: idx, char, used: false }));
    const scrambled = [...lettersArr].sort(() => Math.random() - 0.5);
    setScrambledLetters(scrambled);
    setUserLetters([]);
    setRevealedHint(false);
  };

  const handleTapScrambledLetter = (letterItem: { id: number; char: string; used: boolean }) => {
    if (letterItem.used) return;

    playSound('click', profile.soundEnabled);
    triggerHaptic(15);

    // Add to user letters
    const updatedUser = [...userLetters, { id: letterItem.id, char: letterItem.char }];
    setUserLetters(updatedUser);

    // Mark as used
    setScrambledLetters((prev) =>
      prev.map((l) => (l.id === letterItem.id ? { ...l, used: true } : l))
    );

    // Check if word is complete
    if (updatedUser.length === targetSynonym.length) {
      const userSpelling = updatedUser.map((l) => l.char).join('');
      if (userSpelling === targetSynonym) {
        // CORRECT!
        playSound('correct', profile.soundEnabled);
        triggerHaptic(30);
        const earned = revealedHint ? 15 : 25;
        setScore((s) => s + earned);
        setSolvedCount((c) => c + 1);

        setTimeout(() => {
          advanceNextWord();
        }, 600);
      } else {
        // WRONG!
        playSound('wrong', profile.soundEnabled);
        triggerHaptic(40);
      }
    }
  };

  const handleRemoveUserLetter = (userIndex: number) => {
    const item = userLetters[userIndex];
    if (!item) return;

    playSound('click', profile.soundEnabled);

    // Remove from userLetters
    const updated = [...userLetters];
    updated.splice(userIndex, 1);
    setUserLetters(updated);

    // Mark free in scrambled
    setScrambledLetters((prev) =>
      prev.map((l) => (l.id === item.id ? { ...l, used: false } : l))
    );
  };

  const handleClear = () => {
    setUserLetters([]);
    setScrambledLetters((prev) => prev.map((l) => ({ ...l, used: false })));
    playSound('click', profile.soundEnabled);
  };

  const handleRevealLetter = () => {
    if (revealedHint) return;
    setRevealedHint(true);
    playSound('click', profile.soundEnabled);
  };

  const advanceNextWord = () => {
    if (currentIndex + 1 < wordsQueue.length && solvedCount + 1 < 10) {
      setCurrentIndex((i) => i + 1);
      setupWord(wordsQueue[currentIndex + 1]);
    } else {
      setGameState('completed');
      playSound('win', profile.soundEnabled);
      confetti({ particleCount: 70, spread: 80, origin: { y: 0.6 } });
      onUpdatePoints(score, 10);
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
            <div className="flex items-center gap-1 text-xs font-bold text-indigo-500">
              <Trophy className="w-4 h-4" />
              <span>Synonym Decryption</span>
            </div>
          </div>

          <div className="w-20 h-20 mx-auto rounded-3xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-lg text-4xl">
            🔍
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white">
              Synonym Detective
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
              Decrypt the scrambled synonym for each target vocabulary word. Tap letters in the right order to crack the code and score points!
            </p>
          </div>

          <button
            onClick={initGame}
            className="w-full sm:w-auto px-10 py-4 rounded-2xl font-bold text-base text-white bg-zinc-900 hover:bg-zinc-800 transition-all active:scale-95 flex items-center justify-center gap-2 mx-auto cursor-pointer"
          >
            <Play className="w-5 h-5 fill-white" />
            <span>Play</span>
          </button>
        </div>
      )}

      {/* Playing Active Case */}
      {gameState === 'playing' && currentWord && (
        <div className="space-y-6">
          
          {/* Top Bar */}
          <div className="flex items-center justify-between p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm">
            <button
              onClick={() => setGameState('lobby')}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white"
            >
              ← Exit Detective
            </button>

            <div className="flex items-center gap-4 text-xs font-bold text-slate-600 dark:text-slate-300">
              <span>Case: <strong className="text-indigo-500">{solvedCount + 1}</strong> / 10</span>
              <span>Score: <strong className="text-sky-500">{score}</strong> pts</span>
            </div>
          </div>

          {/* Prompt Card */}
          <div className="rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl p-6 sm:p-8 text-center space-y-4">
            <div className="text-xs font-bold text-indigo-500 uppercase tracking-widest">
              Unscramble Synonym For:
            </div>

            <div className="inline-flex items-center gap-3">
              <h2 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white">
                {currentWord.word}
              </h2>
              <button
                onClick={() => speakWord(currentWord.word)}
                className="p-1.5 text-slate-400 hover:text-indigo-500"
              >
                <Volume2 className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
              ({currentWord.partOfSpeech}) &quot;{currentWord.definition}&quot;
            </p>

            {revealedHint && (
              <div className="text-xs font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 p-2 rounded-xl border border-amber-200 dark:border-amber-900/40">
                Hint: Word starts with &apos;{targetSynonym[0]}&apos; and ends with &apos;{targetSynonym[targetSynonym.length - 1]}&apos;
              </div>
            )}
          </div>

          {/* Answer Slots */}
          <div className="flex items-center justify-center gap-2 flex-wrap min-h-[56px] p-3 rounded-2xl bg-slate-100 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
            {Array.from({ length: targetSynonym.length }).map((_, idx) => {
              const letter = userLetters[idx];
              return (
                <button
                  key={idx}
                  onClick={() => letter && handleRemoveUserLetter(idx)}
                  className={`w-11 h-12 sm:w-13 sm:h-14 rounded-xl border-2 font-black text-lg sm:text-xl flex items-center justify-center transition-all ${
                    letter
                      ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                      : 'bg-white dark:bg-slate-800 border-dashed border-slate-300 dark:border-slate-700 text-transparent'
                  }`}
                >
                  {letter?.char || ''}
                </button>
              );
            })}
          </div>

          {/* Scrambled Letter Tiles Pool */}
          <div className="space-y-4">
            <div className="text-xs font-bold text-slate-500 text-center uppercase tracking-wider">
              Available Letters:
            </div>
            <div className="flex items-center justify-center gap-2 sm:gap-3 flex-wrap">
              {scrambledLetters.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleTapScrambledLetter(item)}
                  disabled={item.used}
                  className={`w-11 h-12 sm:w-13 sm:h-14 rounded-xl border-2 font-black text-lg sm:text-xl transition-all duration-150 active:scale-95 shadow-sm ${
                    item.used
                      ? 'opacity-25 bg-slate-200 dark:bg-slate-700 border-slate-300 text-slate-400 cursor-not-allowed scale-95'
                      : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border-slate-200 dark:border-slate-700 hover:border-indigo-400 hover:scale-105'
                  }`}
                >
                  {item.char}
                </button>
              ))}
            </div>
          </div>

          {/* Action Lifelines */}
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              onClick={handleClear}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition-colors"
            >
              Clear Letters
            </button>

            {!revealedHint && (
              <button
                onClick={handleRevealLetter}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-900/60 hover:bg-amber-100 transition-colors"
              >
                <Lightbulb className="w-4 h-4" />
                <span>Need Clue</span>
              </button>
            )}

            <button
              onClick={advanceNextWord}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors"
            >
              <span>Skip Word</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

        </div>
      )}

      {/* Completed Modal */}
      {gameState === 'completed' && (
        <div className="rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xl p-6 sm:p-10 text-center space-y-6">
          <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-xl text-3xl">
            🕵️
          </div>

          <div className="space-y-1">
            <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
              Investigation Solved!
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              You unscrambled synonyms and cracked the lexical case!
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 max-w-sm mx-auto p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-xs text-slate-500">Total Score</div>
              <div className="text-3xl font-black text-indigo-500 tabular-nums">{score}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">XP Earned</div>
              <div className="text-3xl font-black text-emerald-500 tabular-nums">+{score}</div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center max-w-sm mx-auto">
            <button
              onClick={initGame}
              className="flex-1 py-3 px-6 rounded-xl font-bold text-sm text-white bg-indigo-500 hover:bg-indigo-600 transition-colors shadow-md"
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
