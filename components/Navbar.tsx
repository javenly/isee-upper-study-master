'use client';

import React from 'react';
import Image from 'next/image';
import { UserProfile } from '@/lib/types';
import { Flame, Volume2, VolumeX, LogIn, Bell } from 'lucide-react';
import { playSound } from '@/lib/audio';
import { APP_CONFIG } from '@/lib/app-config';

export type AppTab = 'study' | 'wordbank' | 'games' | 'sets' | 'shop' | 'profile';

interface NavbarProps {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  profile: UserProfile;
  onToggleSound: () => void;
  onOpenStreakModal?: () => void;
  isSignedIn?: boolean;
  onOpenAuthModal?: () => void;
  unreadNewsCount?: number;
  onOpenNewsSidebar?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  profile,
  onToggleSound,
  onOpenStreakModal,
  isSignedIn = false,
  onOpenAuthModal,
  unreadNewsCount = 0,
  onOpenNewsSidebar,
}) => {
  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: 'study', label: 'Study' },
    { id: 'wordbank', label: 'Wordbank' },
    { id: 'games', label: 'Games' },
    ...(APP_CONFIG.showDecksTab ? [{ id: 'sets' as const, label: 'Decks' }] : []),
    { id: 'shop', label: 'Shop' },
    { id: 'profile', label: 'Profile' },
  ];

  const hasUnclaimedBonus =
    profile.streakDays >= 7 &&
    Math.floor(profile.streakDays / 7) > (profile.lastClaimedStreakWeek || 0);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#e6e3dc] bg-[#faf9f6]/95 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-15 flex items-center justify-between gap-4">
        {/* Brand */}
        <button
          type="button"
          onClick={() => {
            playSound('click', profile.soundEnabled);
            setActiveTab('study');
          }}
          className="flex items-center gap-2.5 cursor-pointer select-none shrink-0 text-left group"
        >
          <div className="relative w-8 h-8 flex items-center justify-center">
            <Image
              src="/assets/aistudio/vocab_master_logo.png"
              alt={`${APP_CONFIG.appName} Logo`}
              width={32}
              height={32}
              className="w-full h-full object-contain"
              referrerPolicy="no-referrer"
              priority
            />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-[16px] font-bold tracking-tight text-zinc-900">
              {APP_CONFIG.shortName} <span className="font-normal text-stone-500">Study Master</span>
            </span>
          </div>
        </button>

        {/* Desktop Navigation — clean underline indicator, zero clutter */}
        <nav className="hidden md:flex items-center gap-0.5 h-full">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  playSound('click', profile.soundEnabled);
                  setActiveTab(item.id);
                }}
                className={`relative h-full px-3 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center ${
                  isActive
                    ? 'text-zinc-950 font-semibold'
                    : 'text-stone-500 hover:text-zinc-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute bottom-0 left-3 right-3 h-[2px] bg-[#0088cc] rounded-full" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Utility Strip */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              playSound('click', profile.soundEnabled);
              onOpenStreakModal?.();
            }}
            title="Daily streak"
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold font-mono tabular-nums cursor-pointer transition-colors border ${
              hasUnclaimedBonus
                ? 'bg-[#dc352c] text-white border-[#dc352c]'
                : 'bg-white border-[#e6e3dc] text-zinc-800 hover:border-stone-300'
            }`}
          >
            <Flame className={`w-3.5 h-3.5 ${hasUnclaimedBonus ? 'text-white' : 'text-[#dc352c]'}`} />
            <span>{profile.streakDays}d</span>
          </button>

          <div
            title="Total XP"
            className="hidden lg:flex items-center px-2.5 py-1.5 rounded-lg bg-white border border-[#e6e3dc] text-stone-700 text-xs font-medium font-mono tabular-nums"
          >
            {profile.points.toLocaleString()} xp
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            title={profile.soundEnabled ? 'Mute sound' : 'Enable sound'}
            aria-label="Toggle sound"
            className="p-2 text-stone-500 hover:text-zinc-900 rounded-lg hover:bg-stone-200/60 transition-colors cursor-pointer"
          >
            {profile.soundEnabled ? (
              <Volume2 className="w-4 h-4" strokeWidth={1.75} />
            ) : (
              <VolumeX className="w-4 h-4 text-stone-400" strokeWidth={1.75} />
            )}
          </button>

          {/* News Bell Icon (near profile) */}
          {onOpenNewsSidebar && (
            <button
              type="button"
              onClick={() => {
                playSound('click', profile.soundEnabled);
                onOpenNewsSidebar();
              }}
              title={
                unreadNewsCount > 0
                  ? `${unreadNewsCount} new update${unreadNewsCount === 1 ? '' : 's'}`
                  : 'News & Updates'
              }
              aria-label="Open news sidebar"
              className="relative p-2 text-stone-600 hover:text-zinc-900 rounded-lg hover:bg-stone-200/60 transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" strokeWidth={1.75} />
              {unreadNewsCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#dc352c] ring-2 ring-[#faf9f6]" />
              )}
            </button>
          )}

          {onOpenAuthModal && !isSignedIn ? (
            <button
              type="button"
              onClick={() => {
                playSound('click', profile.soundEnabled);
                onOpenAuthModal();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" strokeWidth={2} />
              <span>Sign in</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                playSound('click', profile.soundEnabled);
                if (onOpenAuthModal) onOpenAuthModal();
                else setActiveTab('profile');
              }}
              className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-lg border border-[#e6e3dc] hover:border-stone-300 transition-colors bg-white cursor-pointer"
            >
              <span className="w-6 h-6 rounded-md bg-[#f3f1ec] flex items-center justify-center text-sm">
                {profile.avatarId === 'default-student' ? '🎓' :
                 profile.avatarId === 'cyber-owl' ? '🦉' :
                 profile.avatarId === 'speed-falcon' ? '🦅' :
                 profile.avatarId === 'neon-fox' ? '🦊' :
                 profile.avatarId === 'word-wizard' ? '🧙‍♂️' :
                 profile.avatarId === 'cosmic-brain' ? '🧠' :
                 profile.avatarId === 'golden-phoenix' ? '🔥' : '🦁'}
              </span>
              <span className="text-xs font-semibold text-zinc-800 hidden lg:inline max-w-[96px] truncate">
                {profile.name}
              </span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
