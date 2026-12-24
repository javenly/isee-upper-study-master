'use client';

import React from 'react';
import { X, BookOpen, Clock, CircleDot, Grid2x2, Search, Timer } from 'lucide-react';

export type StudyModeChoice =
  | 'flashcards'
  | 'blitz'
  | 'pop'
  | 'tiles'
  | 'detective'
  | 'showdown';

interface StudyModePickerModalProps {
  isOpen: boolean;
  setTitle: string;
  wordCount: number;
  onClose: () => void;
  onSelectMode: (mode: StudyModeChoice) => void;
}

const MODES: Array<{
  id: StudyModeChoice;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  accent: string;
}> = [
  {
    id: 'flashcards',
    title: 'Flashcards',
    description: 'Priority-weighted spaced repetition cards.',
    icon: BookOpen,
    accent: 'text-[#0088cc]',
  },
  {
    id: 'blitz',
    title: 'Timed Blitz',
    description: '60-second rapid synonym matching sprint.',
    icon: Clock,
    accent: 'text-[#dc352c]',
  },
  {
    id: 'pop',
    title: 'Synonym Pop',
    description: 'Pop matching bubbles before they drift away.',
    icon: CircleDot,
    accent: 'text-[#0088cc]',
  },
  {
    id: 'tiles',
    title: 'Tile Match',
    description: 'Match each word with its synonym pair.',
    icon: Grid2x2,
    accent: 'text-zinc-800',
  },
  {
    id: 'detective',
    title: 'Synonym Detective',
    description: 'Unscramble letters using clues and definitions.',
    icon: Search,
    accent: 'text-[#0088cc]',
  },
  {
    id: 'showdown',
    title: 'Speed Showdown',
    description: '10 rapid-fire quiz questions under a timer.',
    icon: Timer,
    accent: 'text-[#dc352c]',
  },
];

export const StudyModePickerModal: React.FC<StudyModePickerModalProps> = ({
  isOpen,
  setTitle,
  wordCount,
  onClose,
  onSelectMode,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/45"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white border border-[#e6e3dc] rounded-2xl shadow-xl p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#eceae3]">
          <div>
            <h2 className="font-serif text-2xl font-medium text-zinc-950">
              Choose how to study
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              <span className="font-medium text-zinc-800">{setTitle}</span>
              {' · '}
              <span className="font-mono">{wordCount} words</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-stone-400 hover:text-zinc-900 hover:bg-stone-100 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {MODES.map((mode) => {
            const Icon = mode.icon;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onSelectMode(mode.id)}
                className="vm-card-interactive rounded-xl p-3.5 text-left flex items-start gap-3 cursor-pointer"
              >
                <div className="w-9 h-9 rounded-lg bg-[#f5f3ee] border border-[#e6e3dc] flex items-center justify-center shrink-0">
                  <Icon className={`w-4 h-4 ${mode.accent}`} strokeWidth={1.75} />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-zinc-900">{mode.title}</div>
                  <div className="text-[11px] text-stone-500 leading-snug mt-0.5">
                    {mode.description}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
