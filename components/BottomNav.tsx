'use client';

import React from 'react';
import { BookOpen, Gamepad2, FolderHeart, ShoppingBag, User, Bookmark } from 'lucide-react';
import { playSound } from '@/lib/audio';
import { APP_CONFIG } from '@/lib/app-config';
import { AppTab } from './Navbar';

interface BottomNavProps {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  soundEnabled: boolean;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  setActiveTab,
  soundEnabled,
}) => {
  const tabs: Array<{ id: AppTab; label: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }> = [
    { id: 'study', label: 'Study', icon: BookOpen },
    { id: 'wordbank', label: 'Bank', icon: Bookmark },
    { id: 'games', label: 'Games', icon: Gamepad2 },
    ...(APP_CONFIG.showDecksTab ? [{ id: 'sets' as const, label: 'Decks', icon: FolderHeart }] : []),
    { id: 'shop', label: 'Shop', icon: ShoppingBag },
    { id: 'profile', label: 'Me', icon: User },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#faf9f6]/95 backdrop-blur-sm border-t border-[#e6e3dc] pb-[env(safe-area-inset-bottom)]">
      <div className={`grid ${APP_CONFIG.showDecksTab ? 'grid-cols-6' : 'grid-cols-5'} h-16 max-w-xl mx-auto px-1`}>
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                playSound('click', soundEnabled);
                setActiveTab(tab.id);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] rounded-lg transition-colors ${
                isActive
                  ? 'text-[#0088cc] font-semibold'
                  : 'text-stone-500 hover:text-zinc-900'
              }`}
            >
              <Icon className="w-4 h-4" strokeWidth={isActive ? 2.2 : 1.75} />
              <span className="text-[10px] leading-tight">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
