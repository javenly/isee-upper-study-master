'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import { Github, AlertCircle, CheckCircle2, Lock, Volume2, Check, X } from 'lucide-react';
import type { User as SupabaseUser } from '@supabase/auth-js';
import { APP_CONFIG } from '@/lib/app-config';
import { PREMADE_SETS } from '@/lib/premade-sets';
import { VocabWord } from '@/lib/types';
import { speakWord } from '@/lib/audio';
import {
  isSupabaseConfigured,
  signInWithGitHub,
  signInWithUsername,
  signUpWithUsername,
} from '@/lib/supabase';

interface AuthGateProps {
  onAuthSuccess: (user: SupabaseUser) => void;
}

/**
 * Deterministic daily hash from YYYY-MM-DD so every day shows a different
 * Question of the Day word consistently throughout the day.
 */
function getDailySeed(): { seed: number; dateLabel: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  const key = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const dateLabel = now.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
  return { seed: Math.abs(hash), dateLabel };
}

function pickDailyQuestion(): {
  word: VocabWord;
  correctSynonym: string;
  choices: string[];
  dateLabel: string;
} | null {
  const allWords: VocabWord[] = [];
  const seen = new Set<string>();
  for (const s of PREMADE_SETS) {
    for (const w of s.words) {
      const k = w.word.toLowerCase();
      if (!seen.has(k) && w.synonyms && w.synonyms.length > 0) {
        seen.add(k);
        allWords.push(w);
      }
    }
  }
  if (allWords.length === 0) return null;

  const { seed, dateLabel } = getDailySeed();
  const word = allWords[seed % allWords.length];
  const correctSynonym = word.synonyms[seed % word.synonyms.length];

  // Collect 3 deterministic distractors from other words
  const distractors: string[] = [];
  const used = new Set<string>([
    word.word.toLowerCase(),
    ...word.synonyms.map((s) => s.toLowerCase()),
  ]);

  let cursor = (seed * 7 + 13) % allWords.length;
  let guard = 0;
  while (distractors.length < 3 && guard < allWords.length * 2) {
    const candidateWord = allWords[cursor % allWords.length];
    const candidateSyn = candidateWord.synonyms[0];
    if (candidateSyn) {
      const ck = candidateSyn.toLowerCase();
      if (!used.has(ck)) {
        used.add(ck);
        distractors.push(candidateSyn);
      }
    }
    cursor = (cursor + 17) % allWords.length;
    guard++;
  }

  // Deterministic choice shuffle
  const choices = [correctSynonym, ...distractors];
  for (let i = choices.length - 1; i > 0; i--) {
    const j = (seed + i * 31) % (i + 1);
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }

  return { word, correctSynonym, choices, dateLabel };
}

export const AuthGate: React.FC<AuthGateProps> = ({ onAuthSuccess }) => {
  // Password reset is archived and intentionally inaccessible from the UI.
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [githubLoading, setGithubLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const daily = useMemo(() => pickDailyQuestion(), []);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const isAnswered = selectedChoice !== null;
  const isCorrect = daily ? selectedChoice === daily.correctSynonym : false;

  const handleGitHub = async () => {
    setError(null);
    setMessage(null);
    setGithubLoading(true);
    const res = await signInWithGitHub();
    if (res.error) {
      setError(res.error);
      setGithubLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);

    if (mode === 'signin') {
      const res = await signInWithUsername(username, password);
      setLoading(false);
      if (res.error) {
        setError(res.error);
        return;
      }
      if (res.user) {
        onAuthSuccess(res.user);
      }
    } else {
      const res = await signUpWithUsername(username, password);
      setLoading(false);
      if (res.error) {
        setError(res.error);
        return;
      }
      if (res.needsEmailConfirm) {
        setMessage('Account created. You can now sign in with your username and password.');
      } else if (res.user) {
        onAuthSuccess(res.user);
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#faf9f6] flex flex-col items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Question of the Day (works without signing in) */}
        {daily && (
          <section className="lg:col-span-7 vm-card rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono uppercase tracking-wider text-[#0088cc] font-semibold">
                  Question of the Day
                </span>
                <span className="font-mono text-stone-400">{daily.dateLabel}</span>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2.5">
                  <h2 className="font-serif text-3xl sm:text-4xl font-medium text-zinc-950 tracking-tight">
                    {daily.word.word}
                  </h2>
                  <button
                    type="button"
                    onClick={() => speakWord(daily.word.word)}
                    title="Pronounce"
                    className="p-2 rounded-full bg-[#f3f1ec] text-stone-600 hover:text-[#0088cc] transition-colors cursor-pointer shrink-0"
                  >
                    <Volume2 className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>
                <p className="text-xs text-stone-500">
                  <span className="font-mono uppercase tracking-wider mr-1.5">
                    {daily.word.partOfSpeech}
                  </span>
                  Pick the closest synonym:
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {daily.choices.map((choice) => {
                  const chosen = selectedChoice === choice;
                  const rightAnswer = choice === daily.correctSynonym;

                  let style =
                    'bg-white border-[#dedad0] text-zinc-800 hover:border-zinc-900 hover:bg-[#faf9f6] cursor-pointer';
                  if (isAnswered) {
                    if (rightAnswer) {
                      style = 'bg-emerald-50 border-emerald-400 text-emerald-900 cursor-default';
                    } else if (chosen) {
                      style = 'bg-red-50 border-red-300 text-[#dc352c] cursor-default';
                    } else {
                      style = 'bg-[#faf9f6] border-[#eceae3] text-stone-400 cursor-default';
                    }
                  }

                  return (
                    <button
                      key={choice}
                      type="button"
                      disabled={isAnswered}
                      onClick={() => setSelectedChoice(choice)}
                      className={`px-4 py-3 rounded-xl border text-left text-sm font-medium transition-colors flex items-center justify-between gap-2 ${style}`}
                    >
                      <span>{choice}</span>
                      {isAnswered && rightAnswer && <Check className="w-4 h-4 shrink-0" />}
                      {isAnswered && chosen && !rightAnswer && <X className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {isAnswered && (
                <div className="p-4 rounded-xl bg-[#faf9f6] border border-[#e6e3dc] space-y-1.5">
                  <div
                    className={`text-xs font-semibold ${
                      isCorrect ? 'text-emerald-700' : 'text-[#dc352c]'
                    }`}
                  >
                    {isCorrect
                      ? 'Correct!'
                      : `Not quite — the closest synonym is "${daily.correctSynonym}".`}
                  </div>
                  <p className="text-sm text-zinc-800 leading-relaxed">{daily.word.definition}</p>
                  {daily.word.example && daily.word.example !== daily.word.definition && (
                    <p className="font-serif italic text-xs text-stone-600 pt-0.5">
                      &ldquo;{daily.word.example}&rdquo;
                    </p>
                  )}
                </div>
              )}
            </div>

            <p className="text-xs text-stone-500 pt-3 border-t border-[#eceae3]">
              A new word appears every day. Sign in to build your Wordbank, track mastery, and play all games.
            </p>
          </section>
        )}

        {/* Right: Sign-In Card */}
        <section
          className={`${
            daily ? 'lg:col-span-5' : 'lg:col-span-12 max-w-sm mx-auto'
          } bg-white border border-[#e6e3dc] rounded-2xl shadow-sm p-6 sm:p-7 flex flex-col justify-between gap-5`}
        >
          <div className="space-y-5">
            <div className="flex flex-col items-center text-center space-y-2">
              <div className="w-10 h-10 flex items-center justify-center">
                <Image
                  src="/assets/aistudio/vocab_master_logo.png"
                  alt={`${APP_CONFIG.appName} Logo`}
                  width={40}
                  height={40}
                  className="w-full h-full object-contain"
                  priority
                />
              </div>
              <div>
                <h1 className="font-serif text-2xl font-medium text-zinc-950">
                  {APP_CONFIG.appName}
                </h1>
                <p className="text-xs text-stone-500 mt-1">
                  Sign in to continue studying and save your progress.
                </p>
              </div>
            </div>

            {!isSupabaseConfigured && (
              <div className="p-3 rounded-lg bg-[#faf9f6] border border-[#e6e3dc] text-stone-600 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-stone-500" />
                <span>Sign-in is temporarily unavailable. Please try again later.</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleGitHub}
              disabled={githubLoading || !isSupabaseConfigured}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              <Github className="w-4 h-4" />
              <span>{githubLoading ? 'Redirecting to GitHub...' : 'Continue with GitHub'}</span>
            </button>

            <div className="relative flex items-center justify-center">
              <div className="border-t border-[#eceae3] w-full" />
              <span className="bg-white px-2.5 text-[11px] font-mono text-stone-400 uppercase tracking-wider shrink-0">
                or username
              </span>
              <div className="border-t border-[#eceae3] w-full" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">Username</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="your_username"
                  autoComplete="username"
                  required
                  className="w-full px-3 py-2 rounded-lg border border-[#dedad0] text-sm text-zinc-900 placeholder:text-stone-400 focus:outline-none focus:border-zinc-900"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  required
                  minLength={mode === 'signup' ? 8 : 6}
                  maxLength={128}
                  className="w-full px-3 py-2 rounded-lg border border-[#dedad0] text-sm text-zinc-900 placeholder:text-stone-400 focus:outline-none focus:border-zinc-900"
                />
              </div>

              {error && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {message && (
                <div className="p-2.5 rounded-lg bg-[#faf9f6] border border-[#e6e3dc] text-zinc-700 text-xs flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#0088cc]" />
                  <span>{message}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !isSupabaseConfigured}
                className="w-full py-2.5 px-4 rounded-lg bg-[#0088cc] hover:bg-[#006ea6] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {loading
                  ? mode === 'signin'
                    ? 'Signing in...'
                    : 'Creating account...'
                  : mode === 'signin'
                  ? 'Sign in'
                  : 'Create account'}
              </button>
            </form>

            <div className="text-center text-xs text-stone-500">
              {mode === 'signin' ? (
                <>
                  New here?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setError(null);
                      setMessage(null);
                    }}
                    className="font-semibold text-zinc-900 hover:underline cursor-pointer"
                  >
                    Create account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setError(null);
                      setMessage(null);
                    }}
                    className="font-semibold text-zinc-900 hover:underline cursor-pointer"
                  >
                    Sign in
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="pt-2 border-t border-[#eceae3] flex items-center justify-center gap-1.5 text-[11px] text-stone-400">
            <Lock className="w-3 h-3" />
            <span>Your account is secured</span>
          </div>
        </section>
      </div>
    </div>
  );
};
