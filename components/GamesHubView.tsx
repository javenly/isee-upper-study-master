'use client';

import React, { useState } from 'react';
import { VocabSet, UserProfile } from '@/lib/types';
import { CircleDot, Grid2x2, Search, Timer, Play } from 'lucide-react';
import { playSound } from '@/lib/audio';
import { SynonymPopGame } from './games/SynonymPopGame';
import { TileMatchGame } from './games/TileMatchGame';
import { SynonymDetectiveGame } from './games/SynonymDetectiveGame';
import { SpeedShowdownGame } from './games/SpeedShowdownGame';

interface GamesHubViewProps {
  allSets: VocabSet[];
  profile: UserProfile;
  onUpdatePoints: (xp: number, gems?: number) => void;
  onRecordHighScore: (game: keyof UserProfile['highScores'], score: number) => void;
  onLaunchLive?: () => void;
  initialGame?: 'pop' | 'tiles' | 'detective' | 'showdown' | null;
  initialSetId?: string;
}

export const GamesHubView: React.FC<GamesHubViewProps> = ({
  allSets,
  profile,
  onUpdatePoints,
  onRecordHighScore,
  initialGame = null,
  initialSetId,
}) => {
  const [activeGame, setActiveGame] = useState<'pop' | 'tiles' | 'detective' | 'showdown' | null>(
    initialGame
  );
  const defaultSetId =
    initialSetId || (allSets.some((s) => s.id === 'wordbank') ? 'wordbank' : undefined);

  if (activeGame === 'pop') {
    return (
      <SynonymPopGame
        allSets={allSets}
        profile={profile}
        initialSetId={defaultSetId}
        onUpdatePoints={onUpdatePoints}
        onRecordHighScore={(score) => onRecordHighScore('synonymPop', score)}
        onBack={() => setActiveGame(null)}
      />
    );
  }

  if (activeGame === 'tiles') {
    return (
      <TileMatchGame
        allSets={allSets}
        profile={profile}
        initialSetId={defaultSetId}
        onUpdatePoints={onUpdatePoints}
        onRecordHighScore={(score) => onRecordHighScore('tileMatchBestTime', score)}
        onBack={() => setActiveGame(null)}
      />
    );
  }

  if (activeGame === 'detective') {
    return (
      <SynonymDetectiveGame
        allSets={allSets}
        profile={profile}
        initialSetId={defaultSetId}
        onUpdatePoints={onUpdatePoints}
        onBack={() => setActiveGame(null)}
      />
    );
  }

  if (activeGame === 'showdown') {
    return (
      <SpeedShowdownGame
        allSets={allSets}
        profile={profile}
        initialSetId={defaultSetId}
        onUpdatePoints={onUpdatePoints}
        onRecordHighScore={(score) => onRecordHighScore('showdown', score)}
        onBack={() => setActiveGame(null)}
      />
    );
  }

  const games = [
    {
      id: 'pop' as const,
      title: 'Synonym Pop',
      category: 'Reflex',
      description:
        'Pop drifting bubbles that match the target word before they escape. Skip decoys to keep your lives intact.',
      icon: CircleDot,
      accent: 'text-[#0088cc]',
      highScore: profile.highScores.synonymPop > 0 ? `${profile.highScores.synonymPop} pts` : '—',
    },
    {
      id: 'tiles' as const,
      title: 'Tile Match',
      category: 'Memory',
      description:
        'Flip pairs on a matching grid and connect each vocabulary word with its synonym in the fastest time.',
      icon: Grid2x2,
      accent: 'text-zinc-800',
      highScore:
        profile.highScores.tileMatchBestTime > 0
          ? `${profile.highScores.tileMatchBestTime}s best`
          : '—',
    },
    {
      id: 'detective' as const,
      title: 'Synonym Detective',
      category: 'Word Puzzle',
      description:
        'Unscramble encrypted letter tiles to spell the matching synonym using definitions and context clues.',
      icon: Search,
      accent: 'text-[#0088cc]',
      highScore: 'Endless',
    },
    {
      id: 'showdown' as const,
      title: 'Speed Showdown',
      category: 'Timed Test',
      description:
        'Ten rapid-fire exam questions with a 15-second timer per round and a single 50/50 lifeline.',
      icon: Timer,
      accent: 'text-[#dc352c]',
      highScore: profile.highScores.showdown > 0 ? `${profile.highScores.showdown} pts` : '—',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Header */}
      <div className="border-b border-[#e6e3dc] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-zinc-950">
            Practice Games
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Reinforce definitions and synonyms through timed and puzzle-based drills.
          </p>
        </div>
        <span className="font-mono text-xs text-stone-500">
          {profile.points.toLocaleString()} XP earned
        </span>
      </div>

      {/* 2x2 Games Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {games.map((g) => {
          const Icon = g.icon;
          return (
            <div
              key={g.id}
              onClick={() => {
                playSound('click', profile.soundEnabled);
                setActiveGame(g.id);
              }}
              className="vm-card-interactive rounded-xl p-6 cursor-pointer flex flex-col justify-between gap-6 group"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-lg bg-[#f5f3ee] border border-[#e6e3dc] flex items-center justify-center">
                    <Icon className={`w-5 h-5 ${g.accent}`} strokeWidth={1.75} />
                  </div>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-stone-500">
                    {g.category}
                  </span>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-zinc-900">{g.title}</h3>
                  <p className="text-sm text-stone-600 mt-1 leading-relaxed">{g.description}</p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-[#eceae3]">
                <div className="text-xs text-stone-500">
                  Best:{' '}
                  <span className="font-mono font-semibold text-zinc-800">{g.highScore}</span>
                </div>

                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-zinc-900 group-hover:bg-zinc-800 transition-colors">
                  <Play className="w-3 h-3 fill-white" />
                  <span>Play</span>
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
