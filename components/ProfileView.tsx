'use client';

import React, { useState } from 'react';
import { UserProfile, VocabSet } from '@/lib/types';
import { AVATAR_CATALOG } from '@/lib/premade-sets';
import {
  User,
  Flame,
  CheckCircle2,
  Edit2,
  Check,
  Volume2,
  Database,
  Gift,
  PiggyBank,
  Trash2,
  AlertTriangle,
  X,
} from 'lucide-react';
import { playSound, speakWord } from '@/lib/audio';
import { getWeeklyStreakStatus } from '@/lib/streak-manager';
import { generateFriendCode } from '@/lib/friends';
import { PublicProfileModal } from '@/components/PublicProfileModal';

interface ProfileViewProps {
  profile: UserProfile;
  allSets: VocabSet[];
  onUpdateProfile: (updated: UserProfile) => void;
  onResetProgress: () => void;
  onDeleteAccount?: () => void;
  onOpenStreakModal?: () => void;
  onReplayTutorial?: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  allSets,
  onUpdateProfile,
  onResetProgress,
  onDeleteAccount,
  onOpenStreakModal,
  onReplayTutorial,
}) => {
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(profile.name);
  const [activeTab, setActiveTab] = useState<'stats' | 'words'>('stats');
  const [showPublicPreview, setShowPublicPreview] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  const piggyEnabled = Boolean(profile.piggyBankEnabled);
  const piggyCents = profile.piggyBankCents || 0;
  const piggyFormatted = `$${(piggyCents / 100).toFixed(2)}`;

  const handleTogglePiggyBank = () => {
    const updated: UserProfile = {
      ...profile,
      piggyBankEnabled: !piggyEnabled,
    };
    onUpdateProfile(updated);
    playSound('click', profile.soundEnabled);
  };

  const handleClearPiggyBank = () => {
    if (confirm(`Clear your piggy bank balance (${piggyFormatted}) back to $0.00?`)) {
      const updated: UserProfile = {
        ...profile,
        piggyBankCents: 0,
      };
      onUpdateProfile(updated);
      playSound('click', profile.soundEnabled);
    }
  };

  const handleConfirmDeleteAccount = () => {
    if (deleteConfirmText.trim() !== profile.name) return;
    setIsDeleteModalOpen(false);
    setDeleteConfirmText('');
    if (onDeleteAccount) {
      onDeleteAccount();
    } else {
      onResetProgress();
    }
  };

  const currentAvatar = AVATAR_CATALOG.find((a) => a.id === profile.avatarId) || AVATAR_CATALOG[0];
  const friendCode = profile.friendCode || generateFriendCode(profile.id);

  const currentLevel = profile.level;
  const currentPoints = profile.points;
  const prevLevelThreshold = (currentLevel - 1) * 200;
  const nextLevelThreshold = currentLevel * 200;
  const pointsInCurrentLevel = Math.max(0, currentPoints - prevLevelThreshold);
  const pointsNeededForLevel = nextLevelThreshold - prevLevelThreshold;
  const levelProgressPct = Math.min(100, Math.round((pointsInCurrentLevel / pointsNeededForLevel) * 100));

  const streakStatus = getWeeklyStreakStatus(profile);

  const handleSaveName = () => {
    if (nameInput.trim()) {
      const updated = { ...profile, name: nameInput.trim() };
      onUpdateProfile(updated);
      setIsEditingName(false);
      playSound('click', profile.soundEnabled);
    }
  };

  const allWordsMap = new Map();
  allSets.forEach((s) => s.words.forEach((w) => allWordsMap.set(w.id, w)));
  const masteredWordsList = profile.wordsMastered
    .map((id) => allWordsMap.get(id))
    .filter(Boolean);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Profile Identity Card */}
      <div className="vm-card rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-[#faf9f6] border border-[#dedad0] flex items-center justify-center text-4xl shrink-0">
            {currentAvatar.emoji}
            <span className="absolute -bottom-2 px-2.5 py-0.5 rounded-md bg-zinc-900 text-white font-mono text-[11px] font-semibold">
              Lv.{profile.level}
            </span>
          </div>

          <div className="flex-1 text-center sm:text-left space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              {!isEditingName ? (
                <div className="flex items-center justify-center sm:justify-start gap-2">
                  <h1 className="font-serif text-2xl sm:text-3xl font-medium text-zinc-950">
                    {profile.name}
                  </h1>
                  <button
                    type="button"
                    onClick={() => setIsEditingName(true)}
                    className="p-1.5 text-stone-400 hover:text-zinc-900 rounded-md hover:bg-stone-100 transition-colors cursor-pointer"
                    title="Edit name"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 max-w-xs mx-auto sm:mx-0">
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="px-3 py-1.5 rounded-lg border border-zinc-900 bg-white text-sm font-medium text-zinc-900 outline-none"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={handleSaveName}
                    className="p-2 rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                </div>
              )}

              <span className="text-xs font-medium px-2.5 py-0.5 rounded-md bg-[#f3f1ec] text-stone-700 border border-[#e6e3dc] inline-block self-center sm:self-auto">
                {profile.title}
              </span>
            </div>

            <div className="text-xs text-stone-500 font-mono">
              Friend code: <span className="text-zinc-800 font-semibold">{friendCode}</span>
            </div>

            <div className="space-y-1.5 pt-2 max-w-md mx-auto sm:mx-0">
              <div className="flex justify-between text-xs text-stone-500">
                <span>Level {currentLevel + 1} progress</span>
                <span className="font-mono tabular-nums">
                  {pointsInCurrentLevel} / {pointsNeededForLevel} XP
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#f0ede6] overflow-hidden">
                <div
                  className="h-full bg-[#0088cc] rounded-full transition-all duration-300"
                  style={{ width: `${levelProgressPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                playSound('click', profile.soundEnabled);
                onOpenStreakModal?.();
              }}
              className="px-4 py-3 rounded-xl bg-[#faf9f6] border border-[#e6e3dc] hover:border-stone-300 text-center cursor-pointer transition-colors"
            >
              <Flame className="w-4 h-4 text-[#dc352c] mx-auto" />
              <div className="font-mono text-base font-bold text-zinc-950 mt-1">
                {profile.streakDays}d
              </div>
              <div className="text-[10px] text-stone-500 uppercase tracking-wider">
                {streakStatus.canClaimBonus ? 'Claim' : 'Streak'}
              </div>
            </button>

            <div className="px-4 py-3 rounded-xl bg-[#faf9f6] border border-[#e6e3dc] text-center">
              <div className="text-[11px] font-mono text-[#0088cc] font-bold">GEMS</div>
              <div className="font-mono text-base font-bold text-zinc-950 mt-1">
                {profile.gems}
              </div>
              <div className="text-[10px] text-stone-500 uppercase tracking-wider">Balance</div>
            </div>
          </div>
        </div>
      </div>

      {/* Account & Backup Strip */}
      <div className="vm-card rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#f3f1ec] border border-[#e6e3dc] flex items-center justify-center text-stone-600 shrink-0">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-zinc-900">Account &amp; Backup</h4>
            <p className="text-xs text-stone-500">
              Study progress is saved locally and linked with Supabase Auth when signed in.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {onReplayTutorial && (
            <button
              type="button"
              onClick={() => {
                playSound('click', profile.soundEnabled);
                onReplayTutorial();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-700 bg-white border border-[#dedad0] hover:bg-stone-50 cursor-pointer transition-colors"
            >
              <span>Tutorial</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              playSound('click', profile.soundEnabled);
              setShowPublicPreview(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-700 bg-white border border-[#dedad0] hover:bg-stone-50 cursor-pointer transition-colors"
          >
            <User className="w-3.5 h-3.5" />
            <span>Preview card</span>
          </button>
        </div>
      </div>

      {/* Piggy Bank Feature Card */}
      <div className="vm-card rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#f3f1ec] border border-[#e6e3dc] flex items-center justify-center text-[#0088cc] shrink-0">
            <PiggyBank className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-semibold text-zinc-900">Piggy Bank</h4>
              <span className="font-mono text-xs font-bold text-zinc-900 tabular-nums">
                {piggyFormatted}
              </span>
            </div>
            <p className="text-xs text-stone-500">
              {piggyEnabled
                ? 'On — every word you get right adds $0.01 to your piggy bank.'
                : 'Off — turn on to add $0.01 for every word you get right.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleTogglePiggyBank}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 border ${
            piggyEnabled
              ? 'bg-zinc-900 text-white border-zinc-900 hover:bg-zinc-800'
              : 'bg-white text-zinc-700 border-[#dedad0] hover:bg-stone-50'
          }`}
        >
          {piggyEnabled ? 'Turn off' : 'Turn on'}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#f0ede6] rounded-lg self-start w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('stats')}
          className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'stats' ? 'bg-white text-zinc-900 shadow-xs' : 'text-stone-600 hover:text-zinc-900'
          }`}
        >
          Overview &amp; Records
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('words')}
          className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'words' ? 'bg-white text-zinc-900 shadow-xs' : 'text-stone-600 hover:text-zinc-900'
          }`}
        >
          Mastered Words ({masteredWordsList.length})
        </button>
      </div>

      {/* STATS */}
      {activeTab === 'stats' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div className="vm-card rounded-xl p-4 space-y-1">
              <div className="text-[11px] text-stone-500 uppercase tracking-wider font-semibold">
                Total XP
              </div>
              <div className="font-mono text-2xl font-bold text-zinc-950 tabular-nums">
                {profile.points.toLocaleString()}
              </div>
            </div>

            <div className="vm-card rounded-xl p-4 space-y-1">
              <div className="text-[11px] text-stone-500 uppercase tracking-wider font-semibold">
                Mastered
              </div>
              <div className="font-mono text-2xl font-bold text-[#0088cc] tabular-nums">
                {profile.wordsMastered.length}
              </div>
            </div>

            <div className="vm-card rounded-xl p-4 space-y-1">
              <div className="text-[11px] text-stone-500 uppercase tracking-wider font-semibold">
                Need Review
              </div>
              <div className="font-mono text-2xl font-bold text-[#dc352c] tabular-nums">
                {profile.wordsNeedReview.length}
              </div>
            </div>

            <div className="vm-card rounded-xl p-4 space-y-1">
              <div className="text-[11px] text-stone-500 uppercase tracking-wider font-semibold">
                Avatars
              </div>
              <div className="font-mono text-2xl font-bold text-zinc-950 tabular-nums">
                {profile.unlockedAvatars.length}
              </div>
            </div>
          </div>

          {/* Weekly Streak Card */}
          <div className="vm-card rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#dc352c]" />
                <h3 className="text-sm font-semibold text-zinc-900">
                  7-Day Streak Milestones
                </h3>
                {streakStatus.canClaimBonus && (
                  <span className="px-2 py-0.5 rounded bg-[#dc352c] text-white text-[10px] font-semibold">
                    Reward ready
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-600">
                Week progress: <strong className="text-zinc-900">{streakStatus.dayInCurrentWeek} of 7 days</strong> · Next milestone: {streakStatus.nextReward.tierName} (+{streakStatus.nextReward.xp} XP, +{streakStatus.nextReward.gems} gems).
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                playSound('click', profile.soundEnabled);
                onOpenStreakModal?.();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 transition-colors cursor-pointer shrink-0 self-start sm:self-center"
            >
              <Gift className="w-3.5 h-3.5" />
              <span>{streakStatus.canClaimBonus ? 'Claim bonus' : 'View milestones'}</span>
            </button>
          </div>

          {/* High Scores */}
          <div className="vm-card rounded-xl p-5 sm:p-6 space-y-4">
            <h3 className="text-sm font-semibold text-zinc-900">Game High Scores</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  name: 'Synonym Pop',
                  sub: 'Bubble reflex mode',
                  val: `${profile.highScores.synonymPop} pts`,
                },
                {
                  name: 'Tile Match',
                  sub: 'Fastest clearance time',
                  val:
                    profile.highScores.tileMatchBestTime > 0
                      ? `${profile.highScores.tileMatchBestTime}s`
                      : '—',
                },
                {
                  name: 'Timed Blitz',
                  sub: '60-second synonym sprint',
                  val: `${profile.highScores.timedBlitz} pts`,
                },
                {
                  name: 'Speed Showdown',
                  sub: '10-question exam quiz',
                  val: `${profile.highScores.showdown} pts`,
                },
              ].map((rec) => (
                <div
                  key={rec.name}
                  className="p-3.5 rounded-lg bg-[#faf9f6] border border-[#eceae3] flex items-center justify-between"
                >
                  <div>
                    <div className="text-sm font-semibold text-zinc-900">{rec.name}</div>
                    <div className="text-xs text-stone-500">{rec.sub}</div>
                  </div>
                  <div className="font-mono text-base font-bold text-zinc-900 tabular-nums">
                    {rec.val}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Danger Zone */}
          <div className="rounded-xl border border-red-200 bg-red-50/40 p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#dc352c]">
              <AlertTriangle className="w-4 h-4" />
              <h3 className="text-sm font-semibold uppercase tracking-wider">Danger Zone</h3>
            </div>

            <div className="divide-y divide-red-200/70">
              {/* Clear Piggy Bank */}
              <div className="pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-zinc-900">Clear piggy bank</div>
                  <p className="text-xs text-stone-600">
                    Reset your piggy bank balance ({piggyFormatted}) back to $0.00.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleClearPiggyBank}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#dc352c] bg-white hover:bg-red-50 border border-red-200 transition-colors cursor-pointer shrink-0"
                >
                  <PiggyBank className="w-3.5 h-3.5" />
                  <span>Clear piggy bank</span>
                </button>
              </div>

              {/* Delete Account */}
              <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-zinc-900">Delete account</div>
                  <p className="text-xs text-stone-600">
                    Permanently erase your local profile, Wordbank, progress, and sign out.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteConfirmText('');
                    setIsDeleteModalOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-[#dc352c] hover:bg-red-700 transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete account</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MASTERED WORDS */}
      {activeTab === 'words' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {masteredWordsList.map((word) => (
              <div key={word.id} className="vm-card rounded-xl p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-serif text-lg font-medium text-zinc-950">
                    {word.word}
                  </span>
                  <button
                    type="button"
                    onClick={() => speakWord(word.word)}
                    className="p-1 text-stone-400 hover:text-[#0088cc] cursor-pointer"
                    title="Pronounce"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="text-xs text-[#0088cc] font-medium">
                  {word.synonyms.join(', ')}
                </div>
                <p className="text-xs text-stone-500 line-clamp-2">{word.definition}</p>
              </div>
            ))}
          </div>

          {masteredWordsList.length === 0 && (
            <div className="text-center py-12 rounded-xl bg-white border border-dashed border-[#d8d4cb] p-8 space-y-2">
              <CheckCircle2 className="w-6 h-6 mx-auto text-stone-400" />
              <h4 className="text-sm font-semibold text-zinc-900">No mastered words yet</h4>
              <p className="text-xs text-stone-500 max-w-sm mx-auto">
                Review words three times in flashcards to move them into your mastered list.
              </p>
            </div>
          )}
        </div>
      )}

      {isDeleteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50"
          onClick={() => setIsDeleteModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white border border-[#e6e3dc] rounded-2xl shadow-xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-serif text-xl font-medium text-zinc-950">
                  Delete account
                </h3>
                <p className="text-xs text-stone-500 mt-1">
                  This action cannot be undone. Type your username{' '}
                  <strong className="font-mono text-zinc-900">{profile.name}</strong> to confirm.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                className="p-1 rounded-md text-stone-400 hover:text-zinc-900 hover:bg-stone-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder={profile.name}
              autoFocus
              className="w-full px-3 py-2 rounded-lg border border-[#dedad0] text-sm text-zinc-900 placeholder:text-stone-400 focus:outline-none focus:border-[#dc352c]"
            />

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#eceae3]">
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteAccount}
                disabled={deleteConfirmText.trim() !== profile.name}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#dc352c] hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Confirm delete
              </button>
            </div>
          </div>
        </div>
      )}

      {showPublicPreview && (
        <PublicProfileModal
          user={{
            id: profile.id,
            friendCode,
            name: profile.name,
            avatarId: profile.avatarId,
            title: profile.title,
            level: profile.level,
            points: profile.points,
            streakDays: profile.streakDays,
            wordsMasteredCount: profile.wordsMastered.length,
          }}
          currentUser={profile}
          onClose={() => setShowPublicPreview(false)}
        />
      )}
    </div>
  );
};
