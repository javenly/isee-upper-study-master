'use client';

import React, { useState, useEffect } from 'react';
import { VocabSet, VocabWord, UserProfile } from '@/lib/types';
import { Grid, Clock, Trophy, RotateCcw, Check, Sparkles, Play } from 'lucide-react';
import { playSound, triggerHaptic } from '@/lib/audio';
import confetti from 'canvas-confetti';

interface TileMatchGameProps {
  allSets: VocabSet[];
  profile: UserProfile;
  onUpdatePoints: (xp: number, gems?: number) => void;
  onRecordHighScore: (score: number) => void;
  onBack: () => void;
  initialSetId?: string;
}

interface TileItem {
  id: string; // unique tile id
  pairKey: string; // same for both word and its synonym
  text: string;
  type: 'word' | 'synonym';
  isFlipped: boolean;
  isMatched: boolean;
}

export const TileMatchGame: React.FC<TileMatchGameProps> = ({
  allSets,
  profile,
  onUpdatePoints,
  onRecordHighScore,
  onBack,
  initialSetId,
}) => {
  const defaultSetId =
    initialSetId || (allSets.some((s) => s.id === 'wordbank') ? 'wordbank' : 'all');
  const [gameState, setGameState] = useState<'lobby' | 'playing' | 'won'>('lobby');
  const [selectedSetId, setSelectedSetId] = useState<string>(defaultSetId);
  const [gridSize, setGridSize] = useState<12 | 16>(12); // 6 pairs or 8 pairs
  const [tiles, setTiles] = useState<TileItem[]>([]);
  const [firstFlipped, setFirstFlipped] = useState<TileItem | null>(null);
  const [secondFlipped, setSecondFlipped] = useState<TileItem | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [moves, setMoves] = useState(0);
  const [secondsElapsed, setSecondsElapsed] = useState(0);

  // Generate tiles
  const initBoard = () => {
    // Collect words from selected set
    let pool: VocabWord[] = [];
    if (selectedSetId === 'all') {
      allSets.forEach((s) => pool.push(...s.words));
    } else {
      const found = allSets.find((s) => s.id === selectedSetId);
      pool = found ? [...found.words] : allSets[0].words;
    }

    // Pick pairs
    const numPairs = gridSize / 2;
    const shuffledPool = [...pool].sort(() => Math.random() - 0.5);
    const selectedWords = shuffledPool.slice(0, numPairs);

    const generatedTiles: TileItem[] = [];
    selectedWords.forEach((w, idx) => {
      const syn = w.synonyms[0] || 'equivalent';
      const pairKey = `pair-${w.word.toLowerCase()}-${idx}`;

      // Word tile
      generatedTiles.push({
        id: `tile-w-${idx}`,
        pairKey,
        text: w.word.toUpperCase(),
        type: 'word',
        isFlipped: false,
        isMatched: false,
      });

      // Synonym tile
      generatedTiles.push({
        id: `tile-s-${idx}`,
        pairKey,
        text: syn.toUpperCase(),
        type: 'synonym',
        isFlipped: false,
        isMatched: false,
      });
    });

    // Shuffle the tiles on the board
    const shuffledTiles = [...generatedTiles].sort(() => Math.random() - 0.5);
    setTiles(shuffledTiles);
    setFirstFlipped(null);
    setSecondFlipped(null);
    setIsProcessing(false);
    setMoves(0);
    setSecondsElapsed(0);
    setGameState('playing');
    playSound('click', profile.soundEnabled);
  };

  // Stopwatch timer
  useEffect(() => {
    if (gameState !== 'playing') return;
    const timer = setInterval(() => {
      setSecondsElapsed((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [gameState]);

  const handleTileClick = (tile: TileItem) => {
    if (isProcessing || tile.isFlipped || tile.isMatched) return;

    playSound('click', profile.soundEnabled);
    triggerHaptic(15);

    // Flip this tile
    const updatedTiles = tiles.map((t) => (t.id === tile.id ? { ...t, isFlipped: true } : t));
    setTiles(updatedTiles);

    if (!firstFlipped) {
      setFirstFlipped(tile);
    } else if (!secondFlipped) {
      setSecondFlipped(tile);
      setIsProcessing(true);
      setMoves((m) => m + 1);

      // Check match
      if (firstFlipped.pairKey === tile.pairKey) {
        // MATCH!
        playSound('correct', profile.soundEnabled);
        triggerHaptic(30);

        setTimeout(() => {
          setTiles((prev) =>
            prev.map((t) =>
              t.pairKey === tile.pairKey ? { ...t, isMatched: true, isFlipped: true } : t
            )
          );
          setFirstFlipped(null);
          setSecondFlipped(null);
          setIsProcessing(false);

          // Check if board complete
          const remaining = updatedTiles.filter(
            (t) => !t.isMatched && t.pairKey !== tile.pairKey
          );
          if (remaining.length === 0) {
            handleVictory();
          }
        }, 300);
      } else {
        // NO MATCH
        playSound('wrong', profile.soundEnabled);
        triggerHaptic(40);

        setTimeout(() => {
          setTiles((prev) =>
            prev.map((t) =>
              t.id === firstFlipped.id || t.id === tile.id ? { ...t, isFlipped: false } : t
            )
          );
          setFirstFlipped(null);
          setSecondFlipped(null);
          setIsProcessing(false);
        }, 900);
      }
    }
  };

  const handleVictory = () => {
    setGameState('won');
    playSound('win', profile.soundEnabled);
    confetti({ particleCount: 70, spread: 80, origin: { y: 0.6 } });

    // Record time score (lower is better)
    onRecordHighScore(secondsElapsed);

    // Base XP: 80 - moves bonus
    const xp = Math.max(25, 80 - moves * 2);
    onUpdatePoints(xp, 15);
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
              <span>Best Time: {profile.highScores.tileMatchBestTime > 0 ? `${profile.highScores.tileMatchBestTime}s` : 'None yet'}</span>
            </div>
          </div>

          <div className="w-20 h-20 mx-auto rounded-3xl bg-gradient-to-tr from-emerald-400 to-teal-600 flex items-center justify-center text-white shadow-lg text-4xl">
            🧩
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white">
              Synonym Tile Match
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
              Flip tiles on the grid to connect each target word with its genuine synonym. Complete the board with the fewest moves and fastest time!
            </p>
          </div>

          {/* Board Difficulty (always uses your Wordbank) */}
          <div className="max-w-xs mx-auto text-left">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                Board Difficulty
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setGridSize(12)}
                  className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                    gridSize === 12
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600'
                  }`}
                >
                  12 Tiles (6 Pairs)
                </button>
                <button
                  type="button"
                  onClick={() => setGridSize(16)}
                  className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                    gridSize === 16
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600'
                  }`}
                >
                  16 Tiles (8 Pairs)
                </button>
              </div>
            </div>
          </div>

          <button
            onClick={initBoard}
            className="w-full sm:w-auto px-10 py-4 rounded-2xl font-bold text-base text-white bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 shadow-lg shadow-emerald-500/25 transition-all active:scale-95 flex items-center justify-center gap-2 mx-auto"
          >
            <Play className="w-5 h-5 fill-white" />
            <span>Start Matching Grid</span>
          </button>
        </div>
      )}

      {/* Active Playing Board */}
      {gameState === 'playing' && (
        <div className="space-y-6">
          
          {/* Header Stats */}
          <div className="flex items-center justify-between p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm">
            <button
              onClick={() => setGameState('lobby')}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white"
            >
              ← Exit Grid
            </button>

            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
                <Clock className="w-4 h-4 text-emerald-500" />
                <span className="tabular-nums font-mono text-sm">{secondsElapsed}s</span>
              </div>
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Moves: <span className="text-sky-500 font-extrabold">{moves}</span>
              </div>
            </div>
          </div>

          {/* Tiles Grid */}
          <div
            className={`grid gap-3 sm:gap-4 ${
              gridSize === 12
                ? 'grid-cols-3 sm:grid-cols-4'
                : 'grid-cols-4 sm:grid-cols-4'
            }`}
          >
            {tiles.map((tile) => {
              const isRevealed = tile.isFlipped || tile.isMatched;

              return (
                <button
                  key={tile.id}
                  onClick={() => handleTileClick(tile)}
                  disabled={tile.isMatched || isProcessing}
                  className={`h-24 sm:h-32 rounded-2xl font-black text-xs sm:text-sm p-3 transition-all duration-200 select-none flex flex-col items-center justify-center text-center shadow-sm ${
                    tile.isMatched
                      ? 'bg-emerald-500 text-white border-2 border-emerald-400 scale-[0.98] opacity-90'
                      : isRevealed
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border-2 border-sky-400 shadow-md scale-105'
                      : 'bg-slate-100 dark:bg-slate-700/80 hover:bg-slate-200 text-transparent border border-slate-200 dark:border-slate-600'
                  }`}
                >
                  {isRevealed ? (
                    <>
                      <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 mb-1">
                        {tile.type === 'word' ? 'Word' : 'Synonym'}
                      </span>
                      <span className="break-words line-clamp-2">
                        {tile.text}
                      </span>
                      {tile.isMatched && (
                        <Check className="w-4 h-4 mt-1 text-white animate-bounce" />
                      )}
                    </>
                  ) : (
                    <span className="text-slate-400 dark:text-slate-500 text-2xl font-bold">
                      ?
                    </span>
                  )}
                </button>
              );
            })}
          </div>

        </div>
      )}

      {/* Won Summary Modal */}
      {gameState === 'won' && (
        <div className="rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xl p-6 sm:p-10 text-center space-y-6">
          <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-tr from-emerald-400 to-teal-500 flex items-center justify-center text-white shadow-xl text-3xl">
            ⭐
          </div>

          <div className="space-y-1">
            <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
              Board Cleared!
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              You connected all word-synonym pairs flawlessly.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800 max-w-md mx-auto">
            <div>
              <div className="text-xs text-slate-500">Time</div>
              <div className="text-2xl font-black text-emerald-500 tabular-nums">{secondsElapsed}s</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Moves</div>
              <div className="text-2xl font-black text-sky-500 tabular-nums">{moves}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">XP Earned</div>
              <div className="text-2xl font-black text-amber-500 tabular-nums">+{Math.max(25, 80 - moves * 2)}</div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center max-w-sm mx-auto">
            <button
              onClick={initBoard}
              className="flex-1 py-3 px-6 rounded-xl font-bold text-sm text-white bg-emerald-500 hover:bg-emerald-600 transition-colors shadow-md"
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
