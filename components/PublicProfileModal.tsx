'use client';

import React, { useState, useMemo } from 'react';
import { CommunitySet, VocabSet, UserProfile, FriendEntry } from '@/lib/types';
import { AVATAR_CATALOG } from '@/lib/premade-sets';
import { addFriend, generateFriendCode, loadFriends } from '@/lib/friends';
import {
  X,
  Flame,
  BookOpen,
  FolderPlus,
  Check,
  UserPlus,
  GraduationCap,
} from 'lucide-react';
import { playSound, triggerHaptic } from '@/lib/audio';

export interface PublicScholarUser {
  id: string;
  name: string;
  friendCode?: string;
  avatar?: string;
  avatarId?: string;
  title?: string;
  level?: number;
  points?: number;
  streakDays?: number;
  wordsMasteredCount?: number;
  isBot?: boolean;
  isHost?: boolean;
}

interface PublicProfileModalProps {
  user: PublicScholarUser | null;
  currentUser: UserProfile;
  communitySets?: CommunitySet[];
  onClose: () => void;
  onLaunchStudy?: (setId: string) => void;
  onSaveCustomSet?: (set: VocabSet) => void;
  onFriendsUpdated?: (friends: FriendEntry[]) => void;
}

export const PublicProfileModal: React.FC<PublicProfileModalProps> = ({
  user,
  currentUser,
  communitySets = [],
  onClose,
  onLaunchStudy,
  onSaveCustomSet,
  onFriendsUpdated,
}) => {
  const [savedDeckIds, setSavedDeckIds] = useState<Record<string, boolean>>({});
  const [friendAddedNow, setFriendAddedNow] = useState(false);

  const isMe =
    !!user &&
    (user.id === currentUser.id ||
      user.name.toLowerCase() === currentUser.name.toLowerCase());

  const existingFriends = useMemo(() => {
    if (typeof window === 'undefined') return [];
    return loadFriends();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, friendAddedNow]);

  const isAlreadyFriend = useMemo(() => {
    if (!user || isMe) return false;
    return existingFriends.some(
      (f) => f.id === user.id || (user.friendCode && f.friendCode === user.friendCode)
    );
  }, [user, isMe, existingFriends]);

  const scholarStats = useMemo(() => {
    if (!user) return null;

    if (isMe) {
      const equippedAvatar = AVATAR_CATALOG.find((a) => a.id === currentUser.avatarId);
      return {
        id: currentUser.id,
        friendCode: currentUser.friendCode || generateFriendCode(currentUser.id),
        name: currentUser.name,
        avatar: equippedAvatar?.emoji || '🎓',
        avatarId: currentUser.avatarId,
        title: currentUser.title,
        level: currentUser.level,
        points: currentUser.points,
        streakDays: currentUser.streakDays,
        wordsMasteredCount: currentUser.wordsMastered.length,
      };
    }

    return {
      id: user.id,
      friendCode: user.friendCode || generateFriendCode(user.id),
      name: user.name,
      avatar: user.avatar || '🎓',
      avatarId: user.avatarId || 'default-student',
      title: user.title,
      level: user.level,
      points: user.points,
      streakDays: user.streakDays,
      wordsMasteredCount: user.wordsMasteredCount,
    };
  }, [user, isMe, currentUser]);

  const authoredDecks = useMemo(() => {
    if (!scholarStats) return [];
    return communitySets.filter(
      (deck) =>
        deck.authorId === scholarStats.id ||
        deck.authorName.toLowerCase() === scholarStats.name.toLowerCase()
    );
  }, [scholarStats, communitySets]);

  if (!user || !scholarStats) return null;

  const handleAddFriend = () => {
    if (isMe || isAlreadyFriend) return;
    const result = addFriend({
      id: scholarStats.id,
      friendCode: scholarStats.friendCode,
      name: scholarStats.name,
      avatarId: scholarStats.avatarId,
      avatarEmoji: scholarStats.avatar,
      title: scholarStats.title,
      level: scholarStats.level,
      points: scholarStats.points,
      streakDays: scholarStats.streakDays,
      wordsMasteredCount: scholarStats.wordsMasteredCount,
    });
    if (result.added) {
      setFriendAddedNow(true);
      onFriendsUpdated?.(result.friends);
      playSound('win', currentUser.soundEnabled);
      triggerHaptic(20);
    }
  };

  const handleSaveDeck = (deck: CommunitySet) => {
    if (savedDeckIds[deck.id]) return;

    if (onSaveCustomSet) {
      const importedDeck: VocabSet = {
        id: `custom_import_${deck.id}`,
        title: deck.title,
        subtitle: `Imported from ${scholarStats.name}`,
        category: 'custom',
        categoryLabel: deck.categoryLabel || 'Community Deck',
        description: deck.description,
        badgeColor: 'emerald',
        isCustom: true,
        createdAt: deck.createdAt,
        words: deck.words,
      };
      onSaveCustomSet(importedDeck);
    }

    setSavedDeckIds((prev) => ({ ...prev, [deck.id]: true }));
    playSound('pop', currentUser.soundEnabled);
    triggerHaptic(15);
  };

  const hasPublicStats =
    scholarStats.points !== undefined ||
    scholarStats.level !== undefined ||
    scholarStats.streakDays !== undefined ||
    scholarStats.wordsMasteredCount !== undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-slate-900 px-6 py-5 flex items-start justify-between rounded-t-2xl">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Profile
            </span>
            {isMe && (
              <span className="px-2 py-0.5 rounded bg-white text-slate-800 font-semibold text-[11px]">
                You
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-800 text-white transition-colors cursor-pointer"
            title="Close Profile"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pb-6 -mt-8 space-y-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-end justify-between gap-4">
            <div className="flex flex-col sm:flex-row items-center sm:items-end gap-4 text-center sm:text-left">
              <div className="w-20 h-20 rounded-2xl bg-white p-1 border border-slate-200 shadow-sm shrink-0">
                <div className="w-full h-full rounded-xl bg-slate-100 flex items-center justify-center text-4xl">
                  {scholarStats.avatar}
                </div>
              </div>

              <div className="space-y-1">
                <h2 className="text-xl font-bold text-slate-900">
                  {scholarStats.name}
                </h2>
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs text-slate-500">
                  <span className="font-mono">{scholarStats.friendCode}</span>
                  {scholarStats.title && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 border border-slate-200 font-medium">
                      <GraduationCap className="w-3 h-3" />
                      {scholarStats.title}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {!isMe && (
              <button
                type="button"
                onClick={handleAddFriend}
                disabled={isAlreadyFriend}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-colors shrink-0 ${
                  isAlreadyFriend
                    ? 'bg-slate-100 text-slate-800 border border-slate-200 cursor-default'
                    : 'bg-slate-900 hover:bg-slate-800 text-white cursor-pointer'
                }`}
              >
                {isAlreadyFriend ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Friends</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Add Friend</span>
                  </>
                )}
              </button>
            )}
          </div>

          {hasPublicStats ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
                <div className="text-[11px] text-slate-500">Level</div>
                <div className="text-lg font-bold text-slate-900 tabular-nums">
                  {scholarStats.level ?? '—'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
                <div className="text-[11px] text-slate-500">Total XP</div>
                <div className="text-lg font-bold text-slate-900 tabular-nums">
                  {scholarStats.points !== undefined ? scholarStats.points.toLocaleString() : '—'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
                <div className="text-[11px] text-slate-500">Streak</div>
                <div className="text-lg font-bold text-slate-900 tabular-nums flex items-center justify-center gap-1">
                  <Flame className="w-4 h-4 text-slate-700" />
                  <span>{scholarStats.streakDays !== undefined ? `${scholarStats.streakDays}d` : '—'}</span>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
                <div className="text-[11px] text-slate-500">Mastered</div>
                <div className="text-lg font-bold text-slate-900 tabular-nums">
                  {scholarStats.wordsMasteredCount ?? '—'}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
              No public stats have been shared for this account yet. Share an invite link in the Friends tab to sync real stats.
            </div>
          )}

          {/* Authored Decks */}
          <div className="space-y-3 pt-2 border-t border-slate-200">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Shared Decks ({authoredDecks.length})
            </h3>

            {authoredDecks.length === 0 ? (
              <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-1">
                <BookOpen className="w-5 h-5 mx-auto text-slate-400" />
                <p className="text-xs font-medium text-slate-600">No shared decks yet</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {authoredDecks.map((deck) => {
                  const isSaved = !!savedDeckIds[deck.id];
                  return (
                    <div
                      key={deck.id}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 truncate">
                          {deck.title}
                        </div>
                        <div className="text-xs text-slate-500">
                          {deck.words.length} words · {deck.categoryLabel}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleSaveDeck(deck)}
                          disabled={isSaved}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 cursor-pointer ${
                            isSaved
                              ? 'bg-slate-100 text-slate-800 border border-slate-200'
                              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {isSaved ? <Check className="w-3.5 h-3.5" /> : <FolderPlus className="w-3.5 h-3.5" />}
                          <span>{isSaved ? 'Saved' : 'Save'}</span>
                        </button>
                        {onLaunchStudy && (
                          <button
                            onClick={() => {
                              handleSaveDeck(deck);
                              onLaunchStudy(deck.id);
                              onClose();
                            }}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 cursor-pointer"
                          >
                            Study
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-2 flex justify-end">
            <button
              onClick={onClose}
              className="px-5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
