'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import {
  X,
  ArrowRight,
  ArrowLeft,
  BookOpen,
  SlidersHorizontal,
  Gamepad2,
  Users,
  Bell,
} from 'lucide-react';
import { APP_CONFIG } from '@/lib/app-config';

interface WelcomeTutorialModalProps {
  isOpen: boolean;
  onComplete: () => void;
  onSkip: () => void;
}

interface TutorialStep {
  label: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }> | null;
  detail: React.ReactNode;
}

const STEPS: TutorialStep[] = [
  {
    label: 'Welcome',
    title: `Welcome to ${APP_CONFIG.appName}.`,
    description: APP_CONFIG.description,
    icon: null,
    detail: (
      <div className="grid grid-cols-3 gap-2.5 text-center">
        <div className="p-3 rounded-lg bg-[#faf9f6] border border-[#e6e3dc]">
          <div className="font-mono text-xs font-semibold text-zinc-900">Wordbank</div>
          <div className="text-[11px] text-stone-500 mt-0.5">Active queue</div>
        </div>
        <div className="p-3 rounded-lg bg-[#faf9f6] border border-[#e6e3dc]">
          <div className="font-mono text-xs font-semibold text-zinc-900">6 Modes</div>
          <div className="text-[11px] text-stone-500 mt-0.5">Cards &amp; games</div>
        </div>
        <div className="p-3 rounded-lg bg-[#faf9f6] border border-[#e6e3dc]">
          <div className="font-mono text-xs font-semibold text-zinc-900">No Chat</div>
          <div className="text-[11px] text-stone-500 mt-0.5">Study-focused</div>
        </div>
      </div>
    ),
  },
  {
    label: 'Wordbank',
    title: APP_CONFIG.autoLoadWordbank
      ? `Your full ${APP_CONFIG.shortName} Wordbank is ready.`
      : 'Build your own Wordbank.',
    description: APP_CONFIG.autoLoadWordbank
      ? `All ${APP_CONFIG.shortName} words are already loaded in your Wordbank. You can also add your own custom words with one-click Auto-fill.`
      : 'Decks are collections you pull words from. Add any SAT or ACT deck into your Wordbank, or create your own words with one-click Auto-fill.',
    icon: BookOpen,
    detail: (
      <div className="p-3.5 rounded-lg bg-[#faf9f6] border border-[#e6e3dc] space-y-2 text-xs text-stone-600">
        <div className="flex items-center justify-between">
          <span className="font-medium text-zinc-900">1. Pull from Decks</span>
          <span className="font-mono text-[11px] text-[#0088cc]">Add / Wordbank</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="font-medium text-zinc-900">2. Create custom words</span>
          <span className="font-mono text-[11px] text-[#0088cc]">Auto-fill API</span>
        </div>
      </div>
    ),
  },
  {
    label: 'Priority',
    title: 'Focus on words you actually miss.',
    description:
      'Every word in your Wordbank has a priority level. Missing a word a few times automatically promotes it to a higher priority, while mastering it over time hides it automatically.',
    icon: SlidersHorizontal,
    detail: (
      <div className="space-y-1.5 text-xs">
        {[
          { label: 'High Priority', note: 'Appears most often', cls: 'text-[#dc352c]' },
          { label: 'Priority', note: 'Appears frequently', cls: 'text-[#0088cc]' },
          { label: 'Regular', note: 'Standard rotation', cls: 'text-zinc-800' },
          { label: 'Low Priority', note: 'Appears occasionally', cls: 'text-stone-500' },
          { label: 'Hidden (Mastered)', note: 'Auto-set once mastered; excluded', cls: 'text-stone-400' },
        ].map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between px-3 py-1.5 rounded-md bg-[#faf9f6] border border-[#eceae3]"
          >
            <span className={`font-semibold ${row.cls}`}>{row.label}</span>
            <span className="text-[11px] text-stone-500">{row.note}</span>
          </div>
        ))}
      </div>
    ),
  },
  {
    label: 'Study & Games',
    title: 'Pick any mode when you study.',
    description:
      'Clicking Study lets you launch Flashcards, Timed Blitz, Synonym Pop, Tile Match, Synonym Detective, or Speed Showdown. Your Wordbank is the default set in Games.',
    icon: Gamepad2,
    detail: (
      <div className="flex flex-wrap gap-1.5">
        {[
          'Flashcards',
          'Timed Blitz',
          'Synonym Pop',
          'Tile Match',
          'Synonym Detective',
          'Speed Showdown',
        ].map((mode) => (
          <span
            key={mode}
            className="px-2.5 py-1 rounded-md bg-[#f3f1ec] border border-[#e6e3dc] text-xs font-medium text-zinc-800"
          >
            {mode}
          </span>
        ))}
      </div>
    ),
  },
  {
    label: 'Friends & Updates',
    title: 'Compare progress without distractions.',
    description:
      'Add classmates in Friends with a friend code or invite link (no chat or messaging). When news is posted, a side panel opens—reopen it anytime with the bell icon.',
    icon: Users,
    detail: (
      <div className="p-3.5 rounded-lg bg-[#faf9f6] border border-[#e6e3dc] flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-zinc-800 font-medium">
          <Users className="w-4 h-4 text-[#0088cc]" />
          <span>Friend codes &amp; XP standings</span>
        </div>
        <div className="flex items-center gap-1.5 text-stone-600">
          <Bell className="w-4 h-4 text-[#dc352c]" />
          <span>News bell</span>
        </div>
      </div>
    ),
  },
];

export const WelcomeTutorialModal: React.FC<WelcomeTutorialModalProps> = ({
  isOpen,
  onComplete,
  onSkip,
}) => {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSkip();
      else if (e.key === 'ArrowRight') {
        if (stepIndex < STEPS.length - 1) setStepIndex((i) => i + 1);
        else onComplete();
      } else if (e.key === 'ArrowLeft' && stepIndex > 0) {
        setStepIndex((i) => i - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, stepIndex, onComplete, onSkip]);

  if (!isOpen) return null;

  const step = STEPS[stepIndex];
  const Icon = step.icon;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${APP_CONFIG.appName} tutorial`}
        className="w-full max-w-md bg-white border border-[#e6e3dc] rounded-2xl shadow-xl p-6 space-y-5"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-wider text-stone-500">
            {stepIndex + 1} / {STEPS.length} · {step.label}
          </span>
          <button
            type="button"
            onClick={onSkip}
            className="inline-flex items-center gap-1 text-xs font-medium text-stone-500 hover:text-zinc-900 cursor-pointer"
          >
            <span>Skip</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Visual / Icon */}
        <div className="space-y-3">
          {Icon ? (
            <div className="w-10 h-10 rounded-lg bg-[#f3f1ec] border border-[#e6e3dc] flex items-center justify-center">
              <Icon className="w-5 h-5 text-[#0088cc]" strokeWidth={1.75} />
            </div>
          ) : (
            <div className="w-10 h-10 flex items-center justify-center">
              <Image
                src="/assets/aistudio/vocab_master_logo.png"
                alt={`${APP_CONFIG.appName} Logo`}
                width={38}
                height={38}
                className="w-full h-full object-contain"
              />
            </div>
          )}

          <h2 className="font-serif text-2xl font-medium text-zinc-950 leading-tight">
            {step.title}
          </h2>
          <p className="text-sm text-stone-600 leading-relaxed">{step.description}</p>
        </div>

        {/* Step Illustration */}
        <div>{step.detail}</div>

        {/* Progress Dots */}
        <div className="flex items-center justify-center gap-1.5 pt-1">
          {STEPS.map((s, idx) => (
            <button
              key={s.label}
              type="button"
              onClick={() => setStepIndex(idx)}
              aria-label={`Go to step ${idx + 1}: ${s.label}`}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === stepIndex ? 'w-6 bg-zinc-900' : 'w-1.5 bg-stone-300 hover:bg-stone-400'
              }`}
            />
          ))}
        </div>

        {/* Controls */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#eceae3]">
          <button
            type="button"
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            disabled={isFirst}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-stone-600 hover:bg-stone-100 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={onComplete}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 cursor-pointer"
            >
              <span>Get started</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStepIndex((i) => i + 1)}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 cursor-pointer"
            >
              <span>Next</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
