'use client';

import React, { useState } from 'react';
import { UserProfile, AvatarItem, TitleItem } from '@/lib/types';
import { AVATAR_CATALOG, TITLE_CATALOG } from '@/lib/premade-sets';
import { Check, Lock, Search, X } from 'lucide-react';
import { playSound, triggerHaptic } from '@/lib/audio';
import confetti from 'canvas-confetti';

interface ShopViewProps {
  profile: UserProfile;
  onUpdateProfile: (updated: UserProfile) => void;
}

export const ShopView: React.FC<ShopViewProps> = ({
  profile,
  onUpdateProfile,
}) => {
  const [activeTab, setActiveTab] = useState<'avatars' | 'titles'>('avatars');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [avatarFilter, setAvatarFilter] = useState<'all' | 'common' | 'rare' | 'epic' | 'legendary'>('all');
  const [searchFilter, setSearchFilter] = useState('');

  const filteredAvatars = AVATAR_CATALOG.filter((avatar) => {
    if (avatarFilter !== 'all' && avatar.rarity !== avatarFilter) return false;
    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase();
      return avatar.name.toLowerCase().includes(q) || avatar.description.toLowerCase().includes(q);
    }
    return true;
  });

  const filteredTitles = TITLE_CATALOG.filter((title) => {
    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase();
      return title.title.toLowerCase().includes(q) || title.description.toLowerCase().includes(q);
    }
    return true;
  });

  const handleBuyAvatar = (avatar: AvatarItem) => {
    if (profile.unlockedAvatars.includes(avatar.id)) {
      const updated: UserProfile = { ...profile, avatarId: avatar.id };
      onUpdateProfile(updated);
      playSound('click', profile.soundEnabled);
      setFeedbackMsg(`Equipped "${avatar.name}".`);
      setTimeout(() => setFeedbackMsg(''), 2500);
      return;
    }

    if (profile.gems < avatar.price) {
      playSound('wrong', profile.soundEnabled);
      setFeedbackMsg(`Need ${avatar.price} gems to unlock "${avatar.name}".`);
      setTimeout(() => setFeedbackMsg(''), 3000);
      return;
    }

    playSound('win', profile.soundEnabled);
    triggerHaptic(30);
    confetti({ particleCount: 40, spread: 55, origin: { y: 0.6 } });

    const updated: UserProfile = {
      ...profile,
      gems: profile.gems - avatar.price,
      unlockedAvatars: [...profile.unlockedAvatars, avatar.id],
      avatarId: avatar.id,
    };
    onUpdateProfile(updated);
    setFeedbackMsg(`Unlocked and equipped "${avatar.name}".`);
    setTimeout(() => setFeedbackMsg(''), 3000);
  };

  const handleBuyTitle = (titleItem: TitleItem) => {
    if (profile.unlockedTitles.includes(titleItem.id)) {
      const updated: UserProfile = { ...profile, title: titleItem.title };
      onUpdateProfile(updated);
      playSound('click', profile.soundEnabled);
      setFeedbackMsg(`Equipped title "${titleItem.title}".`);
      setTimeout(() => setFeedbackMsg(''), 2500);
      return;
    }

    if (profile.gems < titleItem.price) {
      playSound('wrong', profile.soundEnabled);
      setFeedbackMsg(`Need ${titleItem.price} gems to unlock "${titleItem.title}".`);
      setTimeout(() => setFeedbackMsg(''), 3000);
      return;
    }

    playSound('win', profile.soundEnabled);
    triggerHaptic(30);
    confetti({ particleCount: 35, spread: 55, origin: { y: 0.6 } });

    const updated: UserProfile = {
      ...profile,
      gems: profile.gems - titleItem.price,
      unlockedTitles: [...profile.unlockedTitles, titleItem.id],
      title: titleItem.title,
    };
    onUpdateProfile(updated);
    setFeedbackMsg(`Unlocked and equipped "${titleItem.title}".`);
    setTimeout(() => setFeedbackMsg(''), 3000);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Editorial Shop Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 border-b border-[#e6e3dc] pb-6">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-zinc-950">
            Rewards Shop
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Spend gems earned from flashcards, daily drills, and games.
          </p>
        </div>

        <div className="vm-card rounded-xl px-4 py-3 flex items-center gap-5">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-stone-400 font-semibold">Gems</div>
            <div className="font-mono text-lg font-bold text-zinc-950 tabular-nums">
              {profile.gems.toLocaleString()}
            </div>
          </div>
          <div className="w-px h-7 bg-[#e6e3dc]" />
          <div>
            <div className="text-[11px] uppercase tracking-wider text-stone-400 font-semibold">Total XP</div>
            <div className="font-mono text-lg font-bold text-[#0088cc] tabular-nums">
              {profile.points.toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      {feedbackMsg && (
        <div className="px-4 py-2.5 rounded-lg bg-white border border-[#dedad0] text-zinc-800 text-xs font-medium text-center">
          {feedbackMsg}
        </div>
      )}

      {/* Tabs & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-[#f0ede6] rounded-lg self-start">
          <button
            type="button"
            onClick={() => {
              playSound('click', profile.soundEnabled);
              setActiveTab('avatars');
              setSearchFilter('');
            }}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'avatars'
                ? 'bg-white text-zinc-900 shadow-xs'
                : 'text-stone-600 hover:text-zinc-900'
            }`}
          >
            Avatars ({profile.unlockedAvatars.length}/{AVATAR_CATALOG.length})
          </button>

          <button
            type="button"
            onClick={() => {
              playSound('click', profile.soundEnabled);
              setActiveTab('titles');
              setSearchFilter('');
            }}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'titles'
                ? 'bg-white text-zinc-900 shadow-xs'
                : 'text-stone-600 hover:text-zinc-900'
            }`}
          >
            Titles ({profile.unlockedTitles.length}/{TITLE_CATALOG.length})
          </button>
        </div>

        <div className="relative sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-400" />
          <input
            type="text"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder={activeTab === 'avatars' ? 'Filter avatars...' : 'Filter titles...'}
            className="w-full pl-9 pr-7 py-2 rounded-lg border border-[#dedad0] bg-white text-xs text-zinc-900 placeholder:text-stone-400 focus:outline-none focus:border-zinc-900"
          />
          {searchFilter && (
            <button
              type="button"
              onClick={() => setSearchFilter('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-zinc-700 p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Rarity filter */}
      {activeTab === 'avatars' && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {[
            { id: 'all', label: 'All' },
            { id: 'common', label: 'Common' },
            { id: 'rare', label: 'Rare' },
            { id: 'epic', label: 'Epic' },
            { id: 'legendary', label: 'Legendary' },
          ].map((pill) => {
            const isSelected = avatarFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => {
                  playSound('click', profile.soundEnabled);
                  setAvatarFilter(pill.id as 'all' | 'common' | 'rare' | 'epic' | 'legendary');
                }}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isSelected
                    ? 'bg-zinc-900 text-white'
                    : 'bg-white text-stone-600 hover:text-zinc-900 border border-[#e6e3dc]'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      )}

      {/* AVATARS */}
      {activeTab === 'avatars' && (
        <>
          {filteredAvatars.length === 0 ? (
            <div className="py-12 text-center p-8 rounded-xl bg-white border border-dashed border-[#d8d4cb] space-y-2">
              <p className="text-sm font-medium text-zinc-800">
                No avatars matching &quot;{searchFilter}&quot;
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchFilter('');
                  setAvatarFilter('all');
                }}
                className="text-xs text-[#0088cc] font-semibold hover:underline cursor-pointer"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredAvatars.map((avatar) => {
                const isUnlocked = profile.unlockedAvatars.includes(avatar.id);
                const isEquipped = profile.avatarId === avatar.id;
                const canAfford = profile.gems >= avatar.price;

                return (
                  <div
                    key={avatar.id}
                    className={`rounded-xl bg-white border p-5 flex flex-col justify-between transition-colors ${
                      isEquipped
                        ? 'border-zinc-900 ring-1 ring-zinc-900'
                        : 'border-[#e6e3dc] hover:border-stone-300'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono uppercase tracking-wider text-stone-500">
                          {avatar.rarity}
                        </span>
                        {isEquipped && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#0088cc]">
                            <Check className="w-3 h-3" />
                            Active
                          </span>
                        )}
                      </div>

                      <div className="w-16 h-16 mx-auto rounded-xl bg-[#faf9f6] border border-[#e6e3dc] flex items-center justify-center text-3xl">
                        {avatar.emoji}
                      </div>

                      <div className="text-center space-y-1">
                        <h3 className="text-sm font-semibold text-zinc-900">{avatar.name}</h3>
                        <p className="text-xs text-stone-500 leading-relaxed">
                          {avatar.description}
                        </p>
                      </div>
                    </div>

                    <div className="pt-4 mt-4 border-t border-[#eceae3]">
                      <button
                        type="button"
                        onClick={() => handleBuyAvatar(avatar)}
                        className={`w-full py-2 rounded-lg font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 ${
                          isEquipped
                            ? 'bg-[#f3f1ec] text-stone-500 cursor-default'
                            : isUnlocked
                            ? 'bg-zinc-900 hover:bg-zinc-800 text-white cursor-pointer'
                            : canAfford
                            ? 'bg-[#0088cc] hover:bg-[#006ea6] text-white cursor-pointer'
                            : 'bg-[#f3f1ec] text-stone-400 cursor-not-allowed'
                        }`}
                      >
                        {isEquipped ? (
                          <span>Equipped</span>
                        ) : isUnlocked ? (
                          <span>Equip</span>
                        ) : (
                          <>
                            <Lock className="w-3 h-3" />
                            <span className="font-mono">{avatar.price} gems</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TITLES */}
      {activeTab === 'titles' && (
        <>
          {filteredTitles.length === 0 ? (
            <div className="py-12 text-center p-8 rounded-xl bg-white border border-dashed border-[#d8d4cb] space-y-2">
              <p className="text-sm font-medium text-zinc-800">
                No titles matching &quot;{searchFilter}&quot;
              </p>
              <button
                type="button"
                onClick={() => setSearchFilter('')}
                className="text-xs text-[#0088cc] font-semibold hover:underline cursor-pointer"
              >
                Clear search
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTitles.map((item) => {
                const isUnlocked = profile.unlockedTitles.includes(item.id);
                const isEquipped = profile.title === item.title;
                const canAfford = profile.gems >= item.price;

                return (
                  <div
                    key={item.id}
                    className={`rounded-xl bg-white border p-5 flex flex-col justify-between transition-colors ${
                      isEquipped ? 'border-zinc-900 ring-1 ring-zinc-900' : 'border-[#e6e3dc]'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono uppercase tracking-wider text-stone-400">
                          Title
                        </span>
                        {isEquipped && (
                          <span className="font-semibold text-[#0088cc]">Active</span>
                        )}
                      </div>
                      <h3 className="font-serif text-lg font-medium text-zinc-950">{item.title}</h3>
                      <p className="text-xs text-stone-500 leading-relaxed">{item.description}</p>
                    </div>

                    <div className="pt-4 mt-4 border-t border-[#eceae3]">
                      <button
                        type="button"
                        onClick={() => handleBuyTitle(item)}
                        className={`w-full py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          isEquipped
                            ? 'bg-[#f3f1ec] text-stone-500 cursor-default'
                            : isUnlocked
                            ? 'bg-zinc-900 hover:bg-zinc-800 text-white'
                            : canAfford
                            ? 'bg-[#0088cc] hover:bg-[#006ea6] text-white'
                            : 'bg-[#f3f1ec] text-stone-400 cursor-not-allowed'
                        }`}
                      >
                        {isEquipped ? 'Active' : isUnlocked ? 'Equip' : `${item.price} gems`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};
