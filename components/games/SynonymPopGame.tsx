'use client';

import React, { useState, useEffect, useRef } from 'react';
import { VocabSet, VocabWord, UserProfile } from '@/lib/types';
import { Heart, Flame, Trophy, Play, RotateCcw, Volume2, Sparkles } from 'lucide-react';
import { playSound, triggerHaptic, speakWord } from '@/lib/audio';
import confetti from 'canvas-confetti';

interface SynonymPopGameProps {
  allSets: VocabSet[];
  profile: UserProfile;
  onUpdatePoints: (xp: number, gems?: number) => void;
  onRecordHighScore: (score: number) => void;
  onBack: () => void;
  initialSetId?: string;
}

interface FloatingBubble {
  id: number;
  word: string;
  isCorrect: boolean;
  x: number; // percentage 5 - 85
  y: number; // percentage 10 - 85
  dx: number;
  dy: number;
  size: number;
  popped: boolean;
  color: string;
}

const BUBBLE_COLORS = [
  'from-sky-400 to-blue-500',
  'from-rose-400 to-red-500',
  'from-indigo-400 to-violet-500',
  'from-amber-400 to-orange-500',
  'from-emerald-400 to-teal-500',
];

export const SynonymPopGame: React.FC<SynonymPopGameProps> = ({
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
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [combo, setCombo] = useState(0);
  const [roundNumber, setRoundNumber] = useState(1);
  const [targetWord, setTargetWord] = useState<VocabWord | null>(null);
  const [bubbles, setBubbles] = useState<FloatingBubble[]>([]);

  const animFrameRef = useRef<number | null>(null);

  // Pool of all words
  const activePool: VocabWord[] = React.useMemo(() => {
    if (selectedSetId === 'all') {
      const list: VocabWord[] = [];
      allSets.forEach((s) => list.push(...s.words));
      return list;
    }
    const found = allSets.find((s) => s.id === selectedSetId);
    return found ? found.words : allSets[0].words;
  }, [allSets, selectedSetId]);

  const initRound = (round: number) => {
    if (!activePool.length) return;
    const word = activePool[Math.floor(Math.random() * activePool.length)];
    setTargetWord(word);

    // Pick 1-2 correct synonyms and 3-4 distractors
    const correctSyns = word.synonyms;
    const chosenCorrect = correctSyns.slice(0, 2);

    // Pick distractors
    const distractors: string[] = [];
    while (distractors.length < 4) {
      const randWord = activePool[Math.floor(Math.random() * activePool.length)];
      if (randWord.id !== word.id && randWord.synonyms[0] && !distractors.includes(randWord.synonyms[0]) && !correctSyns.includes(randWord.synonyms[0])) {
        distractors.push(randWord.synonyms[0]);
      }
    }

    const items = [
      ...chosenCorrect.map((s) => ({ word: s, isCorrect: true })),
      ...distractors.map((s) => ({ word: s, isCorrect: false })),
    ].sort(() => Math.random() - 0.5);

    // Create bubbles with initial positions & velocities
    const newBubbles: FloatingBubble[] = items.map((item, idx) => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.15 + (round * 0.03);
      return {
        id: Date.now() + idx,
        word: item.word,
        isCorrect: item.isCorrect,
        x: 10 + (idx % 3) * 30 + Math.random() * 10,
        y: 20 + Math.floor(idx / 3) * 35 + Math.random() * 10,
        dx: Math.cos(angle) * speed,
        dy: Math.sin(angle) * speed,
        size: 70 + Math.random() * 20,
        popped: false,
        color: BUBBLE_COLORS[idx % BUBBLE_COLORS.length],
      };
    });

    setBubbles(newBubbles);
  };

  const startGame = () => {
    setGameState('playing');
    setScore(0);
    setLives(3);
    setCombo(0);
    setRoundNumber(1);
    initRound(1);
    playSound('click', profile.soundEnabled);
  };

  // Animation physics loop
  useEffect(() => {
    if (gameState !== 'playing') return;

    const updatePhysics = () => {
      setBubbles((prev) =>
        prev.map((b) => {
          if (b.popped) return b;
          let nx = b.x + b.dx;
          let ny = b.y + b.dy;
          let ndx = b.dx;
          let ndy = b.dy;

          // Bounce off boundary walls (percentage 5% to 88%)
          if (nx <= 5 || nx >= 88) {
            ndx = -ndx;
            nx = Math.max(5, Math.min(88, nx));
          }
          if (ny <= 15 || ny >= 85) {
            ndy = -ndy;
            ny = Math.max(15, Math.min(85, ny));
          }

          return { ...b, x: nx, y: ny, dx: ndx, dy: ndy };
        })
      );
      animFrameRef.current = requestAnimationFrame(updatePhysics);
    };

    animFrameRef.current = requestAnimationFrame(updatePhysics);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [gameState]);

  const handlePopBubble = (bubble: FloatingBubble) => {
    if (bubble.popped || gameState !== 'playing') return;

    if (bubble.isCorrect) {
      playSound('pop', profile.soundEnabled);
      triggerHaptic(25);
      const newCombo = combo + 1;
      setCombo(newCombo);
      const points = 15 * Math.min(5, Math.floor(newCombo / 2) + 1);
      setScore((s) => s + points);

      // Mark bubble as popped
      setBubbles((prev) => prev.map((b) => (b.id === bubble.id ? { ...b, popped: true } : b)));

      // Check if all correct bubbles popped in this round
      const remainingCorrect = bubbles.filter((b) => b.isCorrect && b.id !== bubble.id && !b.popped);
      if (remainingCorrect.length === 0) {
        playSound('correct', profile.soundEnabled);
        setTimeout(() => {
          setRoundNumber((r) => {
            const nextRound = r + 1;
            initRound(nextRound);
            return nextRound;
          });
        }, 300);
      }
    } else {
      playSound('wrong', profile.soundEnabled);
      triggerHaptic(50);
      setCombo(0);
      const nextLives = lives - 1;
      setLives(nextLives);

      // Pop the wrong bubble visually
      setBubbles((prev) => prev.map((b) => (b.id === bubble.id ? { ...b, popped: true } : b)));

      if (nextLives <= 0) {
        handleGameOver();
      }
    }
  };

  const handleGameOver = () => {
    setGameState('gameover');
    playSound('win', profile.soundEnabled);
    onRecordHighScore(score);
    const xp = Math.floor(score / 4);
    const gems = Math.floor(score / 35);
    onUpdatePoints(xp, gems);

    if (score > profile.highScores.synonymPop) {
      confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      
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
              <span>Record: {profile.highScores.synonymPop} pts</span>
            </div>
          </div>

          <div className="w-20 h-20 mx-auto rounded-3xl bg-gradient-to-tr from-sky-400 to-blue-600 flex items-center justify-center text-white shadow-lg text-4xl">
            🎈
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white">
              Synonym Pop (Vocab Velocity)
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
              Floating synonym bubbles will bounce around the arena. Pop all matching synonyms before they slip away! Avoid the decoy words or you will lose a heart.
            </p>
          </div>

          <button
            onClick={startGame}
            className="w-full sm:w-auto px-10 py-4 rounded-2xl font-bold text-base text-white bg-zinc-900 hover:bg-zinc-800 transition-all active:scale-95 flex items-center justify-center gap-2 mx-auto cursor-pointer"
          >
            <Play className="w-5 h-5 fill-white" />
            <span>Launch Game</span>
          </button>
        </div>
      )}

      {/* Active Playing Arena */}
      {gameState === 'playing' && targetWord && (
        <div className="space-y-4 select-none">
          
          {/* Top Game Bar */}
          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm">
            
            {/* Lives */}
            <div className="flex items-center gap-1.5">
              {[1, 2, 3].map((heart) => (
                <Heart
                  key={heart}
                  className={`w-5 h-5 ${
                    heart <= lives
                      ? 'text-rose-500 fill-rose-500'
                      : 'text-slate-300 dark:text-slate-600'
                  }`}
                />
              ))}
            </div>

            {/* Target Word Centerpiece */}
            <div className="text-center">
              <span className="text-[10px] uppercase font-bold tracking-widest text-sky-500">
                Pop Synonyms For:
              </span>
              <div className="flex items-center justify-center gap-2">
                <span className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">
                  {targetWord.word}
                </span>
                <button
                  onClick={() => speakWord(targetWord.word)}
                  className="p-1 text-slate-400 hover:text-sky-500"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Score & Streak */}
            <div className="text-right">
              <div className="text-xs text-slate-500">Score</div>
              <div className="text-lg sm:text-xl font-black text-sky-500 tabular-nums">
                {score}
              </div>
            </div>

          </div>

          {/* Interactive Floating Canvas */}
          <div className="relative w-full h-[460px] sm:h-[520px] rounded-3xl bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 border-2 border-slate-800 overflow-hidden shadow-2xl">
            
            {/* Background ambient grid */}
            <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#38bdf8_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none" />

            {/* Floating Bubbles */}
            {bubbles.map((b) => {
              if (b.popped) return null;

              return (
                <button
                  key={b.id}
                  onClick={() => handlePopBubble(b)}
                  style={{
                    position: 'absolute',
                    left: `${b.x}%`,
                    top: `${b.y}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className={`p-3.5 sm:p-4 rounded-full bg-gradient-to-br ${b.color} text-white font-black text-xs sm:text-sm tracking-wide shadow-lg hover:scale-110 active:scale-90 transition-transform cursor-pointer border-2 border-white/40 flex items-center justify-center text-center`}
                >
                  <span className="drop-shadow-sm px-1 break-words">
                    {b.word}
                  </span>
                </button>
              );
            })}

            {/* In-game combo indicator */}
            {combo > 1 && (
              <div className="absolute bottom-4 left-4 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/90 text-white text-xs font-black shadow-lg animate-bounce">
                <Flame className="w-4 h-4 fill-white" />
                <span>{combo}x COMBO!</span>
              </div>
            )}

            {/* Round display */}
            <div className="absolute bottom-4 right-4 text-xs font-bold text-slate-400">
              Round {roundNumber}
            </div>
          </div>

        </div>
      )}

      {/* Game Over Modal */}
      {gameState === 'gameover' && (
        <div className="rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xl p-6 sm:p-10 text-center space-y-6">
          <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-tr from-sky-500 to-rose-500 flex items-center justify-center text-white shadow-xl text-3xl">
            🎈
          </div>

          <div className="space-y-1">
            <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
              Pop Challenge Over!
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              You cleared rounds with rapid lexical recognition!
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 max-w-sm mx-auto p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-xs text-slate-500">Final Score</div>
              <div className="text-3xl font-black text-sky-500 tabular-nums">{score}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">XP Earned</div>
              <div className="text-3xl font-black text-emerald-500 tabular-nums">+{Math.floor(score / 4)}</div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center max-w-sm mx-auto">
            <button
              onClick={startGame}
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
