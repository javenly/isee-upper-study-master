'use client';

import React, { useState, useMemo } from 'react';
import { FriendEntry, UserProfile } from '@/lib/types';
import { AVATAR_CATALOG } from '@/lib/premade-sets';
import {
  addFriend,
  removeFriend,
  toggleCheerFriend,
  buildFriendInviteUrl,
  decodeFriendInvite,
  generateFriendCode,
  normalizeFriendCode,
  isValidFriendCode,
} from '@/lib/friends';
import {
  UserPlus,
  Users,
  Copy,
  Check,
  Flame,
  Trophy,
  Trash2,
  Link2,
  ShieldCheck,
  Swords,
  BarChart3,
  Heart,
  X,
} from 'lucide-react';
import { playSound, triggerHaptic } from '@/lib/audio';

interface FriendsViewProps {
  profile: UserProfile;
  friends: FriendEntry[];
  onUpdateFriends: (friends: FriendEntry[]) => void;
  onLaunchLive: () => void;
}

export const FriendsView: React.FC<FriendsViewProps> = ({
  profile,
  friends,
  onUpdateFriends,
  onLaunchLive,
}) => {
  const myFriendCode = useMemo(
    () => profile.friendCode || generateFriendCode(profile.id),
    [profile.friendCode, profile.id]
  );
  const myAvatar = useMemo(
    () => AVATAR_CATALOG.find((a) => a.id === profile.avatarId)?.emoji || '🎓',
    [profile.avatarId]
  );

  const [inputCodeOrLink, setInputCodeOrLink] = useState('');
  const [manualName, setManualName] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [comparingFriend, setComparingFriend] = useState<FriendEntry | null>(null);
  const [activeSection, setActiveSection] = useState<'list' | 'leaderboard'>('list');

  const showMessage = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((curr) => (curr?.text === text ? null : curr));
    }, 3500);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(myFriendCode);
      setCopiedCode(true);
      playSound('click', profile.soundEnabled);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      showMessage('error', 'Could not copy code. Copy it manually above.');
    }
  };

  const handleCopyInviteLink = async () => {
    try {
      const url = buildFriendInviteUrl(profile);
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      playSound('click', profile.soundEnabled);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      showMessage('error', 'Could not copy invite link.');
    }
  };

  const handleAddFriendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = inputCodeOrLink.trim();
    if (!raw) {
      showMessage('error', 'Enter a friend code or paste an invite link.');
      return;
    }

    // Check if the user pasted a full invite URL or encoded token
    let inviteToken: string | null = null;
    if (raw.includes('addFriend=')) {
      try {
        const parsedUrl = new URL(raw);
        inviteToken = parsedUrl.searchParams.get('addFriend');
      } catch {
        const match = raw.match(/addFriend=([^&\s]+)/);
        inviteToken = match ? match[1] : null;
      }
    } else if (raw.length > 24 && !raw.includes(' ')) {
      inviteToken = raw;
    }

    if (inviteToken) {
      const decoded = decodeFriendInvite(inviteToken);
      if (decoded) {
        if (decoded.id === profile.id || decoded.friendCode === myFriendCode) {
          showMessage('error', 'You cannot add yourself as a friend.');
          return;
        }
        const res = addFriend({
          id: decoded.id,
          friendCode: decoded.friendCode,
          name: decoded.name,
          avatarId: decoded.avatarId,
          avatarEmoji: decoded.avatarEmoji,
          title: decoded.title,
          level: decoded.level,
          points: decoded.points,
          streakDays: decoded.streakDays,
          wordsMasteredCount: decoded.wordsMasteredCount,
          highScores: decoded.highScores,
        });
        if (res.added) {
          onUpdateFriends(res.friends);
          setInputCodeOrLink('');
          setManualName('');
          playSound('win', profile.soundEnabled);
          triggerHaptic(20);
          showMessage('success', `Added ${decoded.name} (${decoded.friendCode}) to your friends.`);
        } else {
          showMessage('error', res.reason || 'Could not add friend.');
        }
        return;
      }
    }

    // Fallback: manual friend code entry
    const normalized = normalizeFriendCode(raw);
    if (!isValidFriendCode(normalized)) {
      showMessage('error', 'Enter a valid friend code (like VM-7K4P) or paste a full invite link.');
      return;
    }
    if (normalized === myFriendCode) {
      showMessage('error', 'You cannot add yourself as a friend.');
      return;
    }
    const cleanName = manualName.trim();
    if (!cleanName) {
      showMessage('error', 'Add a display name for this friend code, or paste their invite link.');
      return;
    }

    const res = addFriend({
      id: `fr_${normalized.replace(/[^A-Z0-9]/g, '')}`,
      friendCode: normalized,
      name: cleanName.slice(0, 32),
      avatarId: 'default-student',
      avatarEmoji: '🎓',
    });

    if (res.added) {
      onUpdateFriends(res.friends);
      setInputCodeOrLink('');
      setManualName('');
      playSound('pop', profile.soundEnabled);
      showMessage('success', `Added ${cleanName} (${normalized}).`);
    } else {
      showMessage('error', res.reason || 'Could not add friend.');
    }
  };

  const handleRemoveFriend = (friend: FriendEntry) => {
    const updated = removeFriend(friend.id);
    onUpdateFriends(updated);
    if (comparingFriend?.id === friend.id) setComparingFriend(null);
    playSound('click', profile.soundEnabled);
  };

  const handleCheer = (friendId: string) => {
    const updated = toggleCheerFriend(friendId);
    onUpdateFriends(updated);
    playSound('pop', profile.soundEnabled);
    triggerHaptic(15);
  };

  const leaderboardEntries = useMemo(() => {
    const me = {
      id: profile.id,
      name: profile.name,
      avatarEmoji: myAvatar,
      friendCode: myFriendCode,
      points: profile.points,
      streakDays: profile.streakDays,
      wordsMasteredCount: profile.wordsMastered.length,
      isMe: true,
    };
    const others = friends.map((f) => ({
      id: f.id,
      name: f.name,
      avatarEmoji: f.avatarEmoji || '🎓',
      friendCode: f.friendCode,
      points: f.points ?? 0,
      streakDays: f.streakDays ?? 0,
      wordsMasteredCount: f.wordsMasteredCount ?? 0,
      isMe: false,
    }));
    return [me, ...others].sort((a, b) => b.points - a.points);
  }, [profile, myAvatar, myFriendCode, friends]);

  const showManualNameField =
    inputCodeOrLink.trim().length > 0 &&
    !inputCodeOrLink.includes('addFriend=') &&
    inputCodeOrLink.trim().length <= 12;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#e6e3dc] pb-6">
        <div className="space-y-1">
          <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-zinc-950">
            Friends
          </h1>
          <p className="text-sm text-stone-600">
            Add classmates by code or invite link to compare progress and standings.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#e6e3dc] text-stone-700 text-xs font-medium shrink-0">
          <ShieldCheck className="w-3.5 h-3.5 text-[#0088cc]" />
          <span>No chat or messaging</span>
        </div>
      </div>

      {/* Top Row: Your Code + Add Friend */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        {/* Your Friend Code Card */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-2xl">
              {myAvatar}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 truncate">{profile.name}</div>
              <div className="text-xs text-slate-500">
                Lv. {profile.level} · {profile.points.toLocaleString()} XP · {profile.streakDays}d streak
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Your Friend Code
            </div>
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="font-mono text-lg font-bold tracking-wider text-slate-900">
                {myFriendCode}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-slate-400 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-slate-900" />
                    <span className="text-slate-900">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyInviteLink}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {copiedLink ? (
              <>
                <Check className="w-4 h-4" />
                <span>Invite link copied</span>
              </>
            ) : (
              <>
                <Link2 className="w-4 h-4" />
                <span>Copy invite link (with stats)</span>
              </>
            )}
          </button>
        </div>

        {/* Add a Friend Card */}
        <form
          onSubmit={handleAddFriendSubmit}
          className="lg:col-span-3 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 flex flex-col justify-between"
        >
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-slate-900" />
              <h2 className="text-sm font-semibold text-slate-900">Add a friend</h2>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Paste a friend&apos;s invite link to automatically import their stats, or enter their short friend code (e.g. <span className="font-mono text-slate-700">VM-7K4P</span>).
            </p>

            <div className="space-y-2.5">
              <input
                type="text"
                value={inputCodeOrLink}
                onChange={(e) => setInputCodeOrLink(e.target.value)}
                placeholder="Paste invite link or enter friend code (e.g. VM-7K4P)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
              />

              {showManualNameField && (
                <input
                  type="text"
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder="Friend's display name"
                  maxLength={32}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
                />
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="min-h-[20px]">
              {feedback && (
                <p
                  className={`text-xs font-medium ${
                    feedback.type === 'success' ? 'text-slate-900' : 'text-red-600'
                  }`}
                >
                  {feedback.text}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors cursor-pointer shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add friend</span>
            </button>
          </div>
        </form>
      </div>

      {/* Section Switcher */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveSection('list')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
            activeSection === 'list'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          Friends ({friends.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('leaderboard')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
            activeSection === 'leaderboard'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          XP Standings
        </button>
      </div>

      {/* Friends List */}
      {activeSection === 'list' && (
        <>
          {friends.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center space-y-2">
              <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 mx-auto flex items-center justify-center">
                <Users className="w-6 h-6 text-slate-900" />
              </div>
              <h3 className="text-base font-semibold text-slate-900">No friends added yet</h3>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                Share your friend code or invite link above to add real classmates. There are no bots or preloaded accounts.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {friends.map((friend) => {
                const hasStats =
                  friend.points !== undefined ||
                  friend.level !== undefined ||
                  friend.wordsMasteredCount !== undefined;

                return (
                  <div
                    key={friend.id}
                    className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col gap-4 hover:border-slate-400 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-2xl shrink-0">
                          {friend.avatarEmoji || '🎓'}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 truncate">
                            {friend.name}
                          </div>
                          <div className="text-xs text-slate-500 font-mono">
                            {friend.friendCode}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveFriend(friend)}
                        title="Remove friend"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {hasStats ? (
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="py-2 px-2 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="text-[11px] text-slate-500">Level</div>
                          <div className="text-sm font-bold text-slate-900">
                            {friend.level ?? 1}
                          </div>
                        </div>
                        <div className="py-2 px-2 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="text-[11px] text-slate-500">XP</div>
                          <div className="text-sm font-bold text-slate-900 tabular-nums">
                            {(friend.points ?? 0).toLocaleString()}
                          </div>
                        </div>
                        <div className="py-2 px-2 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="text-[11px] text-slate-500">Streak</div>
                          <div className="text-sm font-bold text-slate-900 tabular-nums flex items-center justify-center gap-1">
                            <Flame className="w-3.5 h-3.5 text-slate-700" />
                            <span>{friend.streakDays ?? 0}d</span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="py-2.5 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                        Added by code. Ask {friend.name} to share their invite link to sync stats.
                      </div>
                    )}

                    {/* Strictly non-chat actions */}
                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => handleCheer(friend.id)}
                        disabled={friend.cheered}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          friend.cheered
                            ? 'bg-slate-100 text-slate-800 border border-slate-200 cursor-default'
                            : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-400 hover:bg-slate-100 cursor-pointer'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${friend.cheered ? 'fill-slate-800 text-slate-700' : ''}`} />
                        <span>{friend.cheered ? 'Cheered' : 'Cheer'}</span>
                      </button>

                      {hasStats && (
                        <button
                          type="button"
                          onClick={() => setComparingFriend(friend)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:border-slate-400 hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          <BarChart3 className="w-3.5 h-3.5" />
                          <span>Compare</span>
                        </button>
                      )}

                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* XP Standings */}
      {activeSection === 'leaderboard' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Trophy className="w-4 h-4 text-slate-900" />
              <span>Friends XP Standings</span>
            </div>
            <span className="text-xs text-slate-500">
              {leaderboardEntries.length} {leaderboardEntries.length === 1 ? 'player' : 'players'}
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {leaderboardEntries.map((entry, idx) => (
              <div
                key={entry.id}
                className={`px-5 py-3.5 flex items-center justify-between gap-4 ${
                  entry.isMe ? 'bg-slate-100' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-6 text-center text-sm font-bold text-slate-500 tabular-nums">
                    {idx + 1}
                  </span>
                  <span className="text-xl shrink-0">{entry.avatarEmoji}</span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate flex items-center gap-2">
                      <span>{entry.name}</span>
                      {entry.isMe && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-900 text-white">
                          You
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">
                      {entry.wordsMasteredCount} mastered · {entry.streakDays}d streak
                    </div>
                  </div>
                </div>

                <div className="text-sm font-bold text-slate-900 tabular-nums shrink-0">
                  {entry.points.toLocaleString()} XP
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Side-by-side comparison modal */}
      {comparingFriend && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          onClick={() => setComparingFriend(null)}
        >
          <div
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Compare Progress</h3>
              <button
                type="button"
                onClick={() => setComparingFriend(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 text-center text-xs font-semibold text-slate-500 border-b border-slate-200 pb-3">
              <div className="text-slate-900 truncate">You</div>
              <div>Metric</div>
              <div className="text-slate-900 truncate">{comparingFriend.name}</div>
            </div>

            <div className="space-y-3 text-sm tabular-nums">
              {[
                { label: 'Level', mine: profile.level, theirs: comparingFriend.level ?? 1 },
                { label: 'XP', mine: profile.points, theirs: comparingFriend.points ?? 0 },
                { label: 'Streak (days)', mine: profile.streakDays, theirs: comparingFriend.streakDays ?? 0 },
                { label: 'Mastered', mine: profile.wordsMastered.length, theirs: comparingFriend.wordsMasteredCount ?? 0 },
                { label: 'Timed Blitz', mine: profile.highScores.timedBlitz, theirs: comparingFriend.highScores?.timedBlitz ?? 0 },
                { label: 'Synonym Pop', mine: profile.highScores.synonymPop, theirs: comparingFriend.highScores?.synonymPop ?? 0 },
              ].map((row) => (
                <div key={row.label} className="grid grid-cols-3 items-center text-center">
                  <span className={row.mine >= row.theirs ? 'font-bold text-slate-900' : 'text-slate-600'}>
                    {row.mine.toLocaleString()}
                  </span>
                  <span className="text-xs text-slate-500">{row.label}</span>
                  <span className={row.theirs > row.mine ? 'font-bold text-slate-900' : 'text-slate-600'}>
                    {row.theirs.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setComparingFriend(null)}
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
