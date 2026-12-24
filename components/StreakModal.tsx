'use client';

import React from 'react';
import { UserProfile } from '@/lib/types';
import { X, Flame, Trophy, Gift, CheckCircle2, Calendar } from 'lucide-react';
import {
  getWeeklyStreakStatus,
  claimWeeklyStreakReward,
  calculateWeeklyStreakReward,
} from '@/lib/streak-manager';
import { playSound } from '@/lib/audio';
import confetti from 'canvas-confetti';

interface StreakModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  onUpdateProfile: (profile: UserProfile) => void;
}

export const StreakModal: React.FC<StreakModalProps> = ({
  isOpen,
  onClose,
  profile,
  onUpdateProfile,
}) => {
  if (!isOpen) return null;

  const status = getWeeklyStreakStatus(profile);

  const handleClaim = (weekNum?: number) => {
    const { profile: updated } = claimWeeklyStreakReward(weekNum);
    onUpdateProfile(updated);
    playSound('win', profile.soundEnabled);
    confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
  };

  const previewWeeks = [1, 2, 3, 4].map((w) => calculateWeeklyStreakReward(w));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl bg-white rounded-2xl border border-[#e6e3dc] shadow-xl p-6 space-y-6 my-8 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-[#eceae3]">
          <div>
            <h3 className="font-serif text-2xl font-medium text-zinc-950">
              Study Streak
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              Complete a study session each day to earn weekly XP and gem milestones.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              playSound('click', profile.soundEnabled);
              onClose();
            }}
            className="p-1.5 text-stone-400 hover:text-zinc-900 rounded-md hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Streak Summary */}
        <div className="p-5 rounded-xl bg-[#faf9f6] border border-[#e6e3dc] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-[#dc352c]" />
                <span>Current streak</span>
              </div>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="font-mono text-4xl font-bold text-zinc-950">
                  {status.currentStreak}
                </span>
                <span className="text-sm text-stone-500">days</span>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <div className="px-3.5 py-2.5 rounded-lg bg-white border border-[#e6e3dc]">
                <div className="text-[10px] uppercase tracking-wider text-stone-400 font-semibold">
                  Best
                </div>
                <div className="font-mono font-bold text-zinc-900 flex items-center gap-1 mt-0.5">
                  <Trophy className="w-3.5 h-3.5 text-stone-500" />
                  <span>{status.bestStreak}d</span>
                </div>
              </div>
              <div className="px-3.5 py-2.5 rounded-lg bg-white border border-[#e6e3dc]">
                <div className="text-[10px] uppercase tracking-wider text-stone-400 font-semibold">
                  Weeks
                </div>
                <div className="font-mono font-bold text-[#0088cc] flex items-center gap-1 mt-0.5">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{status.completedWeeks}</span>
                </div>
              </div>
            </div>
          </div>

          {/* 7-Day Cycle */}
          <div className="space-y-2 pt-2 border-t border-[#eceae3]">
            <div className="flex items-center justify-between text-xs text-stone-600">
              <span>Current 7-day cycle ({status.dayInCurrentWeek}/7)</span>
              <span className="font-mono text-[11px] text-stone-500">
                {status.daysUntilNextReward === 0
                  ? 'Milestone reached'
                  : `${status.daysUntilNextReward}d remaining`}
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {status.weekDayCheckmarks.map((isDone, idx) => {
                const isFinalDay = idx === 6;
                const isCurrentToday = idx + 1 === status.dayInCurrentWeek;
                return (
                  <div
                    key={idx}
                    className={`flex flex-col items-center justify-center py-2 px-1 rounded-lg border text-center ${
                      isDone
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : isCurrentToday
                        ? 'bg-white border-zinc-900 text-zinc-900'
                        : 'bg-white border-[#e6e3dc] text-stone-400'
                    }`}
                  >
                    <span className="font-mono text-[10px] font-semibold">
                      {isFinalDay ? 'D7' : `D${idx + 1}`}
                    </span>
                    <div className="mt-1">
                      {isDone ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <div className="w-3 h-3 rounded-full border border-stone-300" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {status.canClaimBonus && status.unclaimedReward && (
            <div className="p-3.5 rounded-lg bg-zinc-900 text-white flex flex-col sm:flex-row items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-stone-300">
                  Week {status.unclaimedReward.weekNumber} complete
                </div>
                <div className="text-sm font-semibold">
                  +{status.unclaimedReward.xp} XP &amp; +{status.unclaimedReward.gems} gems
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleClaim(status.unclaimedReward?.weekNumber)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white text-zinc-900 hover:bg-stone-100 text-xs font-semibold cursor-pointer shrink-0"
              >
                <Gift className="w-3.5 h-3.5" />
                <span>Claim reward</span>
              </button>
            </div>
          )}
        </div>

        {/* Milestones */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Weekly Milestones
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {previewWeeks.map((reward) => {
              const isClaimed = (profile.lastClaimedStreakWeek || 0) >= reward.weekNumber;
              const isReady = status.completedWeeks >= reward.weekNumber && !isClaimed;

              return (
                <div
                  key={reward.weekNumber}
                  className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                    isClaimed
                      ? 'bg-[#faf9f6] border-[#eceae3] opacity-65'
                      : isReady
                      ? 'bg-white border-zinc-900'
                      : 'bg-white border-[#e6e3dc]'
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold text-zinc-900">
                      Week {reward.weekNumber} · {reward.tierName}
                    </div>
                    <div className="font-mono text-[11px] text-stone-500 mt-0.5">
                      +{reward.xp} XP · +{reward.gems} gems
                    </div>
                  </div>

                  {isClaimed ? (
                    <span className="text-[11px] font-medium text-stone-500">Claimed</span>
                  ) : isReady ? (
                    <button
                      type="button"
                      onClick={() => handleClaim(reward.weekNumber)}
                      className="px-3 py-1 rounded-md text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 cursor-pointer"
                    >
                      Claim
                    </button>
                  ) : (
                    <span className="font-mono text-[11px] text-stone-400">
                      {reward.requiredDays}d
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-[#eceae3]">
          <button
            type="button"
            onClick={() => {
              playSound('click', profile.soundEnabled);
              onClose();
            }}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
