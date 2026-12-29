'use client';

import React, { useState } from 'react';
import { X, Github, User, LogOut, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { User as SupabaseUser } from '@supabase/auth-js';
import {
  isSupabaseConfigured,
  signInWithGitHub,
  signInWithUsername,
  signUpWithUsername,
  updateAccountPassword,
  signOutAccount,
  getDisplayNameFromUser,
} from '@/lib/supabase';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  authUser: SupabaseUser | null;
  onAuthSuccess: (user: SupabaseUser) => void;
  onSignOut: () => void;
  isRecoveryMode?: boolean;
  onRecoveryComplete?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  authUser,
  onAuthSuccess,
  onSignOut,
  isRecoveryMode = false,
  onRecoveryComplete,
}) => {
  // Password reset is archived and intentionally inaccessible from the UI.
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [githubLoading, setGithubLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  if (!isOpen) return null;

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

    if (isRecoveryMode) {
      if (password !== confirmPassword) {
        setLoading(false);
        setError('Passwords do not match.');
        return;
      }
      const res = await updateAccountPassword(password);
      setLoading(false);
      if (res.error) {
        setError(res.error);
        return;
      }
      setPassword('');
      setConfirmPassword('');
      setMessage('Password updated.');
      onRecoveryComplete?.();
      return;
    }

    if (mode === 'signin') {
      const res = await signInWithUsername(username, password);
      setLoading(false);
      if (res.error) {
        setError(res.error);
        return;
      }
      if (res.user) {
        onAuthSuccess(res.user);
        setUsername('');
        setPassword('');
        onClose();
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
        setUsername('');
        setPassword('');
        onClose();
      }
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    await signOutAccount();
    setLoading(false);
    onSignOut();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white border border-[#e6e3dc] rounded-2xl shadow-xl p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl font-medium text-zinc-950">
              {isRecoveryMode
                ? 'Set new password'
                : authUser
                ? 'Account'
                : mode === 'signin'
                ? 'Sign in'
                : 'Create account'}
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              {isRecoveryMode
                ? 'Choose a new password for your account.'
                : authUser
                ? 'Signed in.'
                : 'Continue with GitHub or your username.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isRecoveryMode ? (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">New password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={128}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">Confirm password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your new password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={128}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
              />
            </div>

            {error && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {message && (
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 text-xs flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{message}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-[#0088cc] hover:bg-[#006ea6] text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-60"
            >
              {loading ? 'Updating...' : 'Update password'}
            </button>
          </form>
        ) : authUser ? (
          <div className="space-y-4">
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-slate-200 flex items-center justify-center text-slate-700 shrink-0">
                <User className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 truncate">
                  {getDisplayNameFromUser(authUser)}
                </div>
                <div className="text-xs text-slate-500 truncate">
                  {authUser.app_metadata?.provider === 'github'
                    ? 'GitHub account'
                    : 'Username account'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 cursor-pointer transition-colors disabled:opacity-50"
            >
              <LogOut className="w-4 h-4" />
              <span>{loading ? 'Signing out...' : 'Sign out'}</span>
            </button>
          </div>
        ) : (
          <>
            {!isSupabaseConfigured && (
              <div className="p-3 rounded-lg bg-[#faf9f6] border border-[#e6e3dc] text-stone-600 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-stone-500" />
                <span>Sign-in is temporarily unavailable. Please try again later.</span>
              </div>
            )}

            {/* GitHub OAuth */}
            <button
              type="button"
              onClick={handleGitHub}
              disabled={githubLoading}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-60"
            >
              <Github className="w-4 h-4" />
              <span>{githubLoading ? 'Redirecting to GitHub...' : 'Continue with GitHub'}</span>
            </button>

            <div className="relative flex items-center justify-center">
              <div className="border-t border-slate-200 w-full" />
              <span className="bg-white px-2.5 text-[11px] text-slate-400 uppercase tracking-wider shrink-0">
                or username
              </span>
              <div className="border-t border-slate-200 w-full" />
            </div>

            {/* Username + Password Form */}
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Username</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="your_username"
                  autoComplete="username"
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  required
                  minLength={mode === 'signup' ? 8 : 6}
                  maxLength={128}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                />
              </div>

              {error && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {message && (
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 text-xs flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{message}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-60"
              >
                {loading
                  ? mode === 'signin'
                    ? 'Signing in...'
                    : 'Creating account...'
                  : mode === 'signin'
                  ? 'Sign in with username'
                  : 'Create account'}
              </button>
            </form>

            <div className="text-center text-xs text-slate-500">
              {mode === 'signin' ? (
                <>
                  Need an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setError(null);
                      setMessage(null);
                    }}
                    className="font-medium text-slate-900 hover:underline cursor-pointer"
                  >
                    Sign up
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
                    className="font-medium text-slate-900 hover:underline cursor-pointer"
                  >
                    Sign in
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
