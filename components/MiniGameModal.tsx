'use client';

import React from 'react';
import {
  LiveRoomState,
  MiniGameReward,
} from '@/lib/live-types';
import {
  WheelOption,
  CrystalOption,
  SurvivalOption,
  ChestOption,
} from '@/lib/live-utils';
import { Sparkles, Zap, Heart, Coins } from 'lucide-react';

interface MiniGameModalProps {
  room: LiveRoomState | null;
  currentUserId: string;
  miniGameState: {
    mode: 'wheel' | 'crystal' | 'supply' | 'resurrect' | 'chest';
    qIndex: number;
    options: any[];
    selectedIndex: number | null;
    claimedReward: MiniGameReward | null;
    leaderId?: string;
    leaderName?: string;
  } | null;
  isWheelSpinning: boolean;
  wheelDegree: number;
  onSpinWheel: () => void;
  onClaimReward: (reward: any, selectedIdx: number) => void;
  onClose: () => void;
}

export default function MiniGameModal({
  room,
  currentUserId,
  miniGameState,
  isWheelSpinning,
  wheelDegree,
  onSpinWheel,
  onClaimReward,
  onClose,
}: MiniGameModalProps) {
  if (!room || !miniGameState || miniGameState.qIndex !== room.currentQuestionIndex) return null;
  if (room.status !== 'question' && room.status !== 'round_reveal' && room.status !== 'countdown') return null;

  const myPlayer = room.players[currentUserId];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4 animate-fadeIn">
      <div
        className={`max-w-2xl w-full border-2 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 text-center text-white relative overflow-hidden ${
          miniGameState.mode === 'wheel'
            ? 'bg-gradient-to-b from-indigo-950 via-slate-900 to-purple-950 border-purple-500/60 shadow-[0_0_60px_rgba(168,85,247,0.35)]'
            : miniGameState.mode === 'crystal'
            ? 'bg-gradient-to-b from-amber-950/90 via-slate-900 to-orange-950 border-amber-500/60 shadow-[0_0_60px_rgba(245,158,11,0.35)]'
            : miniGameState.mode === 'supply'
            ? 'bg-gradient-to-b from-slate-900 via-rose-950/60 to-slate-950 border-rose-500/60 shadow-[0_0_60px_rgba(244,63,94,0.35)]'
            : miniGameState.mode === 'resurrect'
            ? 'bg-gradient-to-b from-slate-950 via-purple-950 to-emerald-950 border-emerald-500/60 shadow-[0_0_60px_rgba(16,185,129,0.35)]'
            : 'bg-slate-900 border-amber-500/60 shadow-[0_0_60px_rgba(245,158,11,0.35)]'
        }`}
      >
        {/* Background ambient lighting */}
        <div className="absolute -top-24 -left-24 w-64 h-64 bg-sky-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-64 h-64 bg-amber-500/20 rounded-full blur-3xl pointer-events-none" />

        {/* ---------------- MODE 1: LUCKY PRIZE WHEEL (CLASSIC ARENA) ---------------- */}
        {miniGameState.mode === 'wheel' && (
          <div className="space-y-6 relative">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-purple-500/25 border border-purple-400/40 text-purple-300 font-black text-xs uppercase tracking-wider">
                <Sparkles className="w-4 h-4 text-purple-400" />
                <span>Correct Synonym! +1,000 Base XP</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight uppercase">
                {miniGameState.claimedReward ? 'Prize Wheel Stopped! 🎉' : 'Spin the Lucky Prize Wheel! 🎡'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 max-w-md mx-auto">
                {miniGameState.claimedReward
                  ? 'Power-up unlocked! Check out your tactical reward below:'
                  : 'Answered correctly! Tap SPIN THE WHEEL to claim 2X Boosts, 50/50 Lasers, Shields, or Rainbow Jackpots!'}
              </p>
            </div>

            {/* SVG Rotating Prize Wheel */}
            <div className="relative w-64 h-64 sm:w-72 sm:h-72 mx-auto my-2">
              {/* Top Pointer */}
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
                <div className="w-0 h-0 border-l-[14px] border-l-transparent border-r-[14px] border-r-transparent border-t-[24px] border-t-amber-400 drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)]" />
              </div>

              <svg
                viewBox="0 0 300 300"
                className="w-full h-full drop-shadow-[0_0_30px_rgba(168,85,247,0.45)]"
                style={{
                  transform: `rotate(${wheelDegree}deg)`,
                  transition: isWheelSpinning ? 'transform 3.2s cubic-bezier(0.12, 0.8, 0.32, 1)' : 'none',
                }}
              >
                {/* 6 Wheel Sectors */}
                {miniGameState.options.map((opt: WheelOption, i: number) => {
                  const startAngle = i * 60;
                  const endAngle = (i + 1) * 60;
                  const startRad = (startAngle - 90) * (Math.PI / 180);
                  const endRad = (endAngle - 90) * (Math.PI / 180);
                  const x1 = 150 + 140 * Math.cos(startRad);
                  const y1 = 150 + 140 * Math.sin(startRad);
                  const x2 = 150 + 140 * Math.cos(endRad);
                  const y2 = 150 + 140 * Math.sin(endRad);
                  const pathD = `M 150 150 L ${x1} ${y1} A 140 140 0 0 1 ${x2} ${y2} Z`;

                  const midRad = ((startAngle + endAngle) / 2 - 90) * (Math.PI / 180);
                  const textX = 150 + 95 * Math.cos(midRad);
                  const textY = 150 + 95 * Math.sin(midRad);

                  const sectorColors = [
                    '#ec4899', // Pink (Rainbow Jackpot)
                    '#f59e0b', // Amber (2X Double Points)
                    '#06b6d4', // Cyan (50/50 Laser)
                    '#10b981', // Emerald (Aegis Shield)
                    '#8b5cf6', // Violet (Rocket Boost)
                    '#3b82f6', // Sky (Gem Bounty)
                  ];

                  return (
                    <g key={i}>
                      <path d={pathD} fill={sectorColors[i % sectorColors.length]} stroke="#1e1b4b" strokeWidth="3" />
                      <text
                        x={textX}
                        y={textY}
                        fill="#ffffff"
                        fontSize="22"
                        textAnchor="middle"
                        dominantBaseline="central"
                        transform={`rotate(${startAngle + 30}, ${textX}, ${textY})`}
                      >
                        {opt.emoji}
                      </text>
                    </g>
                  );
                })}

                {/* Outer Rim */}
                <circle cx="150" cy="150" r="142" fill="none" stroke="#fbbf24" strokeWidth="6" />
                <circle cx="150" cy="150" r="147" fill="none" stroke="#1e1b4b" strokeWidth="3" />

                {/* Center Hub */}
                <circle cx="150" cy="150" r="44" fill="#0f172a" stroke="#fbbf24" strokeWidth="4" />
              </svg>

              {/* Center Clickable Spin Hub */}
              {!miniGameState.claimedReward && (
                <button
                  onClick={onSpinWheel}
                  disabled={isWheelSpinning}
                  className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-20 h-20 rounded-full font-black text-xs uppercase tracking-wider text-slate-950 flex flex-col items-center justify-center gap-0.5 shadow-xl transition-all cursor-pointer ${
                    isWheelSpinning
                      ? 'bg-amber-300 opacity-90 scale-95 cursor-not-allowed animate-pulse'
                      : 'bg-gradient-to-tr from-amber-400 to-yellow-300 hover:scale-110 active:scale-95 shadow-amber-500/50'
                  }`}
                >
                  <span className="text-base">{isWheelSpinning ? '🌀' : '🎡'}</span>
                  <span>{isWheelSpinning ? 'SPINNING' : 'SPIN!'}</span>
                </button>
              )}
            </div>

            {/* Won Prize Display Card */}
            {miniGameState.claimedReward ? (
              <div className="p-5 rounded-2xl bg-gradient-to-b from-purple-500/25 to-slate-800 border-2 border-purple-400/60 shadow-xl space-y-2 animate-scaleUp">
                <span className="inline-block px-3 py-0.5 rounded-full bg-purple-500/30 text-purple-300 text-[10px] font-black uppercase tracking-wider">
                  {miniGameState.claimedReward.badge || 'WHEEL PRIZE'}
                </span>
                <div className="text-4xl animate-bounce">{miniGameState.claimedReward.emoji}</div>
                <div className="text-xl font-black text-white">{miniGameState.claimedReward.title}</div>
                <div className="text-xs font-bold text-slate-200">{miniGameState.claimedReward.effect}</div>
                <div className="text-lg font-black text-purple-300">+{miniGameState.claimedReward.points || 0} XP!</div>
              </div>
            ) : (
              <button
                onClick={onSpinWheel}
                disabled={isWheelSpinning}
                className="w-full sm:w-auto px-8 py-3.5 rounded-2xl font-black text-sm uppercase tracking-wider text-slate-950 bg-gradient-to-r from-amber-400 to-yellow-300 hover:from-amber-300 hover:to-yellow-200 active:scale-95 shadow-lg shadow-amber-400/25 transition-all cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <span>{isWheelSpinning ? 'Wheel is Spinning... 🌀' : 'Spin the Wheel Now 🎡'}</span>
              </button>
            )}

            {/* Dismiss button when claimed */}
            {miniGameState.claimedReward && (
              <div className="pt-2">
                <button
                  onClick={onClose}
                  className="px-8 py-3 rounded-xl font-black text-xs uppercase tracking-wider text-white bg-purple-600 hover:bg-purple-500 active:scale-95 shadow-lg transition-all cursor-pointer"
                >
                  Equip Power-Up &amp; Continue →
                </button>
              </div>
            )}
          </div>
        )}

        {/* ---------------- MODE 2: LIGHTNING CRYSTAL SMASH (SPEED BLITZ) ---------------- */}
        {miniGameState.mode === 'crystal' && (
          <div className="space-y-6 relative">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-500/25 border border-amber-400/40 text-amber-300 font-black text-xs uppercase tracking-wider">
                <Zap className="w-4 h-4 text-amber-400" />
                <span>Speed Blitz Bonus Locked!</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight uppercase">
                {miniGameState.selectedIndex === null ? 'Smash an Elemental Crystal! ⚡' : 'Crystal Shattered! 💥'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 max-w-md mx-auto">
                {miniGameState.selectedIndex === null
                  ? 'Click one of the crackling crystals to smash it and absorb its lightning points!'
                  : 'You absorbed massive lightning power! Check out your crystal loot:'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 relative">
              {miniGameState.options.map((crystal: CrystalOption, idx: number) => {
                const isSelected = miniGameState.selectedIndex === idx;
                const isOpened = miniGameState.selectedIndex !== null;

                if (!isOpened) {
                  return (
                    <button
                      key={idx}
                      onClick={() => onClaimReward(crystal, idx)}
                      className="p-6 sm:p-7 rounded-2xl sm:rounded-3xl bg-gradient-to-b from-amber-500/20 via-orange-500/10 to-slate-900 border-2 border-amber-400/50 hover:border-amber-300 hover:scale-105 active:scale-95 transition-all duration-200 shadow-lg hover:shadow-amber-500/30 cursor-pointer group flex flex-col items-center justify-between gap-3 text-center"
                    >
                      <div className="text-5xl sm:text-6xl group-hover:scale-120 transition-transform duration-200 animate-bounce">
                        {crystal.emoji}
                      </div>
                      <div className="space-y-1">
                        <div className="font-black text-sm text-amber-200 group-hover:text-white transition-colors">
                          {crystal.name}
                        </div>
                        <span className="inline-block px-3 py-1 rounded-full bg-amber-500/30 text-amber-300 text-[10px] font-black uppercase tracking-wider group-hover:bg-amber-400 group-hover:text-slate-950 transition-colors">
                          Smash To Unleash ⚡
                        </span>
                      </div>
                    </button>
                  );
                }

                if (isSelected) {
                  return (
                    <div
                      key={idx}
                      className={`p-6 sm:p-7 rounded-2xl sm:rounded-3xl bg-gradient-to-b ${crystal.color || 'from-amber-400 to-orange-600'} text-white ring-4 ring-yellow-300 shadow-2xl scale-105 transition-all flex flex-col items-center justify-between gap-3 text-center relative overflow-hidden`}
                    >
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/40 text-[9px] font-black uppercase text-yellow-300">
                        {crystal.badge || 'SMASHED'}
                      </span>
                      <div className="text-5xl sm:text-6xl animate-bounce pt-1">
                        {crystal.emoji}
                      </div>
                      <div className="space-y-1">
                        <div className="font-black text-base text-white drop-shadow-sm">
                          {crystal.name}
                        </div>
                        <div className="text-xs font-bold text-white/95">
                          {crystal.effect}
                        </div>
                        <div className="text-xl font-black text-yellow-200 pt-1">
                          +{crystal.points} Lightning XP!
                        </div>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-white/20 text-white text-[10px] font-black uppercase">
                        Absorbed ⚡
                      </span>
                    </div>
                  );
                }

                return (
                  <div
                    key={idx}
                    className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-slate-800/80 border border-slate-700/80 opacity-75 flex flex-col items-center justify-between gap-2 text-center"
                  >
                    <span className="text-3xl sm:text-4xl">{crystal.emoji}</span>
                    <div className="space-y-0.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Other Crystal Had:
                      </div>
                      <div className="font-extrabold text-xs text-slate-200">
                        {crystal.name}
                      </div>
                      <div className="text-xs font-black text-amber-400">
                        +{crystal.points} XP
                      </div>
                    </div>
                    <span className="text-[9px] font-semibold text-slate-500">Unselected</span>
                  </div>
                );
              })}
            </div>

            {miniGameState.selectedIndex !== null && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-slate-800">
                <div className="text-xs font-bold text-amber-300">
                  ⚡ Lightning speed points credited to your score!
                </div>
                <button
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider text-slate-950 bg-amber-400 hover:bg-amber-300 active:scale-95 shadow-md transition-all cursor-pointer"
                >
                  Awesome! Continue →
                </button>
              </div>
            )}
          </div>
        )}

        {/* ---------------- MODE 3: DUNGEON SUPPLY DROP (SURVIVAL ALIVE) ---------------- */}
        {miniGameState.mode === 'supply' && (
          <div className="space-y-6 relative">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-rose-500/25 border border-rose-400/40 text-rose-300 font-black text-xs uppercase tracking-wider">
                <Heart className="w-4 h-4 fill-rose-400 text-rose-400" />
                <span>Survived The Round! +1,000 XP</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight uppercase">
                {miniGameState.selectedIndex === null ? 'Loot a Survival Supply Drop! 📦' : 'Supplies Secured! 🛡️'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 max-w-md mx-auto">
                {miniGameState.selectedIndex === null
                  ? 'Click a supply crate to discover Life Elixirs (+1 Heart), Bastion Shields, or Berserk Potions!'
                  : 'Survival gear equipped! Check out what you salvaged:'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 relative">
              {miniGameState.options.map((item: SurvivalOption, idx: number) => {
                const isSelected = miniGameState.selectedIndex === idx;
                const isOpened = miniGameState.selectedIndex !== null;
                const crateNames = ['Reinforced Footlocker', 'Bastion Supply Crate', 'Ancient Dungeon Relic'];

                if (!isOpened) {
                  return (
                    <button
                      key={idx}
                      onClick={() => onClaimReward(item, idx)}
                      className="p-6 sm:p-7 rounded-2xl sm:rounded-3xl bg-gradient-to-b from-rose-500/20 via-pink-500/10 to-slate-900 border-2 border-rose-400/50 hover:border-rose-300 hover:scale-105 active:scale-95 transition-all duration-200 shadow-lg hover:shadow-rose-500/30 cursor-pointer group flex flex-col items-center justify-between gap-3 text-center"
                    >
                      <div className="text-5xl sm:text-6xl group-hover:scale-120 transition-transform duration-200 animate-bounce">
                        📦
                      </div>
                      <div className="space-y-1">
                        <div className="font-black text-sm text-rose-200 group-hover:text-white transition-colors">
                          {crateNames[idx % 3]}
                        </div>
                        <span className="inline-block px-3 py-1 rounded-full bg-rose-500/30 text-rose-300 text-[10px] font-black uppercase tracking-wider group-hover:bg-rose-400 group-hover:text-slate-950 transition-colors">
                          Crack Open 📦
                        </span>
                      </div>
                    </button>
                  );
                }

                if (isSelected) {
                  return (
                    <div
                      key={idx}
                      className={`p-6 sm:p-7 rounded-2xl sm:rounded-3xl bg-gradient-to-b ${item.color || 'from-rose-500 to-pink-600'} text-white ring-4 ring-rose-300 shadow-2xl scale-105 transition-all flex flex-col items-center justify-between gap-3 text-center relative overflow-hidden`}
                    >
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/40 text-[9px] font-black uppercase text-rose-200">
                        {item.badge || 'EQUIPPED'}
                      </span>
                      <div className="text-5xl sm:text-6xl animate-bounce pt-1">
                        {item.emoji}
                      </div>
                      <div className="space-y-1">
                        <div className="font-black text-base text-white drop-shadow-sm">
                          {item.name}
                        </div>
                        <div className="text-xs font-bold text-white/95">
                          {item.effect}
                        </div>
                        <div className="text-xl font-black text-rose-200 pt-1">
                          +{item.points} XP
                        </div>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-white/20 text-white text-[10px] font-black uppercase">
                        Equipped 🛡️
                      </span>
                    </div>
                  );
                }

                return (
                  <div
                    key={idx}
                    className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-slate-800/80 border border-slate-700/80 opacity-75 flex flex-col items-center justify-between gap-2 text-center"
                  >
                    <span className="text-3xl sm:text-4xl">{item.emoji}</span>
                    <div className="space-y-0.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Other Crate Held:
                      </div>
                      <div className="font-extrabold text-xs text-slate-200">
                        {item.name}
                      </div>
                      <div className="text-xs font-black text-rose-400">
                        +{item.points} XP
                      </div>
                    </div>
                    <span className="text-[9px] font-semibold text-slate-500">Unselected</span>
                  </div>
                );
              })}
            </div>

            {miniGameState.selectedIndex !== null && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-slate-800">
                <div className="text-xs font-bold text-rose-300">
                  ❤️ Survival supplies ready for the next chamber!
                </div>
                <button
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider text-slate-950 bg-rose-400 hover:bg-rose-300 active:scale-95 shadow-md transition-all cursor-pointer"
                >
                  Equip &amp; Continue →
                </button>
              </div>
            )}
          </div>
        )}

        {/* ---------------- MODE 4: GHOST SOUL REBIRTH (SURVIVAL ELIMINATED) ---------------- */}
        {miniGameState.mode === 'resurrect' && (
          <div className="space-y-6 relative">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 font-black text-xs uppercase tracking-wider">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <span>Ghost Question Answered Correctly!</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight uppercase">
                {miniGameState.selectedIndex === null ? 'Pick a Forbidden Soul Crypt! 💀' : 'Crypt Unsealed! 🔮'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 max-w-md mx-auto">
                {miniGameState.selectedIndex === null
                  ? 'Answered from beyond the grave! Crack open a crypt to steal a soul and REVIVE back to life with 1 Heart!'
                  : 'Check out the forbidden relic you claimed from the crypt:'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 relative">
              {miniGameState.options.map((crypt: SurvivalOption, idx: number) => {
                const isSelected = miniGameState.selectedIndex === idx;
                const isOpened = miniGameState.selectedIndex !== null;
                const cryptNames = ['Obsidian Crypt', 'Pharaoh Sarcophagus', 'Nether Sepulcher'];

                if (!isOpened) {
                  return (
                    <button
                      key={idx}
                      onClick={() => onClaimReward(crypt, idx)}
                      className="p-6 sm:p-7 rounded-2xl sm:rounded-3xl bg-gradient-to-b from-purple-500/20 via-emerald-500/10 to-slate-900 border-2 border-emerald-400/50 hover:border-emerald-300 hover:scale-105 active:scale-95 transition-all duration-200 shadow-lg hover:shadow-emerald-500/30 cursor-pointer group flex flex-col items-center justify-between gap-3 text-center"
                    >
                      <div className="text-5xl sm:text-6xl group-hover:scale-120 transition-transform duration-200 animate-bounce">
                        ⚰️
                      </div>
                      <div className="space-y-1">
                        <div className="font-black text-sm text-emerald-200 group-hover:text-white transition-colors">
                          {cryptNames[idx % 3]}
                        </div>
                        <span className="inline-block px-3 py-1 rounded-full bg-emerald-500/30 text-emerald-300 text-[10px] font-black uppercase tracking-wider group-hover:bg-emerald-400 group-hover:text-slate-950 transition-colors">
                          Unseal Crypt 💀
                        </span>
                      </div>
                    </button>
                  );
                }

                if (isSelected) {
                  return (
                    <div
                      key={idx}
                      className={`p-6 sm:p-7 rounded-2xl sm:rounded-3xl bg-gradient-to-b ${crypt.color || 'from-emerald-500 to-teal-700'} text-white ring-4 ring-emerald-300 shadow-2xl scale-105 transition-all flex flex-col items-center justify-between gap-3 text-center relative overflow-hidden`}
                    >
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/40 text-[9px] font-black uppercase text-emerald-200">
                        {crypt.badge || 'UNSEALED'}
                      </span>
                      <div className="text-5xl sm:text-6xl animate-bounce pt-1">
                        {crypt.emoji}
                      </div>
                      <div className="space-y-1">
                        <div className="font-black text-base text-white drop-shadow-sm">
                          {crypt.name}
                        </div>
                        <div className="text-xs font-bold text-white/95">
                          {crypt.effect}
                        </div>
                        <div className="text-xl font-black text-emerald-200 pt-1">
                          +{crypt.points} XP
                        </div>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-white/20 text-white text-[10px] font-black uppercase">
                        {crypt.powerUp === 'resurrect' ? '❤️ REBORN TO LIFE!' : 'Ghost XP Claimed'}
                      </span>
                    </div>
                  );
                }

                return (
                  <div
                    key={idx}
                    className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-slate-800/80 border border-slate-700/80 opacity-75 flex flex-col items-center justify-between gap-2 text-center"
                  >
                    <span className="text-3xl sm:text-4xl">{crypt.emoji}</span>
                    <div className="space-y-0.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Other Crypt Held:
                      </div>
                      <div className="font-extrabold text-xs text-slate-200">
                        {crypt.name}
                      </div>
                      <div className="text-xs font-black text-emerald-400">
                        +{crypt.points} XP
                      </div>
                    </div>
                    <span className="text-[9px] font-semibold text-slate-500">Unselected</span>
                  </div>
                );
              })}
            </div>

            {miniGameState.selectedIndex !== null && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-slate-800">
                <div className="text-xs font-bold text-emerald-300">
                  {miniGameState.claimedReward?.powerUp === 'resurrect'
                    ? '🎉 YOU RETURNED TO LIFE WITH 1 HEART! Fight on!'
                    : 'Ghost points secured! Answer again next round for another chance to revive!'}
                </div>
                <button
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider text-slate-950 bg-emerald-400 hover:bg-emerald-300 active:scale-95 shadow-md transition-all cursor-pointer"
                >
                  Awesome! Continue →
                </button>
              </div>
            )}
          </div>
        )}

        {/* ---------------- MODE 5: MYSTERY CHESTS (GOLD QUEST) ---------------- */}
        {miniGameState.mode === 'chest' && (
          <div className="space-y-6 relative">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 font-black text-xs uppercase tracking-wider">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>Correct Synonym! +1,000 Base Pts</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight uppercase">
                {miniGameState.selectedIndex === null ? 'Choose Your Mystery Chest! 🎁' : 'Treasure Unlocked! 🎉'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 max-w-md mx-auto">
                {miniGameState.selectedIndex === null
                  ? 'Click on one of the 3 mystery chests below to crack it open and claim the treasure inside!'
                  : 'You unlocked a treasure reward! Check out what you got and what the other chests held:'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 relative">
              {miniGameState.options.map((option: ChestOption, idx: number) => {
                const isSelected = miniGameState.selectedIndex === idx;
                const isOpened = miniGameState.selectedIndex !== null;
                const chestThemes = [
                  { name: 'Gilded Vault', icon: '🧰', defaultBorder: 'border-amber-400/50 hover:border-amber-300' },
                  { name: 'Royal Chest', icon: '🎁', defaultBorder: 'border-yellow-400/50 hover:border-yellow-300' },
                  { name: 'Ancient Relic', icon: '📦', defaultBorder: 'border-orange-400/50 hover:border-orange-300' },
                ];
                const theme = chestThemes[idx % 3];

                if (!isOpened) {
                  return (
                    <button
                      key={idx}
                      onClick={() => onClaimReward(option, idx)}
                      className={`p-6 sm:p-7 rounded-2xl sm:rounded-3xl bg-gradient-to-b from-amber-500/20 via-yellow-500/10 to-slate-800/80 border-2 ${theme.defaultBorder} hover:scale-105 active:scale-95 transition-all duration-200 shadow-lg hover:shadow-amber-500/25 cursor-pointer group flex flex-col items-center justify-between gap-3 text-center`}
                    >
                      <div className="text-5xl sm:text-6xl group-hover:scale-120 transition-transform duration-200 animate-bounce">
                        {theme.icon}
                      </div>
                      <div className="space-y-1">
                        <div className="font-black text-sm text-amber-200 group-hover:text-white transition-colors">
                          {theme.name}
                        </div>
                        <span className="inline-block px-3 py-1 rounded-full bg-amber-500/30 text-amber-300 text-[10px] font-black uppercase tracking-wider group-hover:bg-amber-400 group-hover:text-slate-950 transition-colors">
                          Tap To Open ⚡
                        </span>
                      </div>
                    </button>
                  );
                }

                if (isSelected) {
                  return (
                    <div
                      key={idx}
                      className={`p-6 sm:p-7 rounded-2xl sm:rounded-3xl bg-gradient-to-b ${option.color || 'from-amber-400 to-yellow-600'} text-white ring-4 ring-yellow-300 shadow-2xl scale-105 transition-all flex flex-col items-center justify-between gap-3 text-center relative overflow-hidden`}
                    >
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/40 text-[9px] font-black uppercase text-yellow-300">
                        {option.badge || 'CLAIMED'}
                      </span>
                      <div className="text-5xl sm:text-6xl animate-bounce pt-1">
                        {option.emoji}
                      </div>
                      <div className="space-y-1">
                        <div className="font-black text-base text-white drop-shadow-sm">
                          {option.title}
                        </div>
                        <div className="text-xs font-bold text-white/95">
                          {option.effect}
                        </div>
                        <div className="text-xl font-black text-yellow-200 pt-1">
                          +{option.gold} Gold!
                        </div>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-white/20 text-white text-[10px] font-black uppercase">
                        Your Prize ✨
                      </span>
                    </div>
                  );
                }

                return (
                  <div
                    key={idx}
                    className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-slate-800/80 border border-slate-700/80 opacity-75 flex flex-col items-center justify-between gap-2 text-center"
                  >
                    <span className="text-3xl sm:text-4xl">{option.emoji}</span>
                    <div className="space-y-0.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Other Chest Had:
                      </div>
                      <div className="font-extrabold text-xs text-slate-200">
                        {option.title}
                      </div>
                      <div className="text-xs font-black text-amber-400">
                        +{option.gold}g
                      </div>
                    </div>
                    <span className="text-[9px] font-semibold text-slate-500">Unselected</span>
                  </div>
                );
              })}
            </div>

            {miniGameState.selectedIndex !== null && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-slate-800">
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-300 font-black text-sm">
                  <Coins className="w-4 h-4 fill-amber-400" />
                  <span>Your Total Gold: {(myPlayer?.gold || 0) + (miniGameState.claimedReward?.gold || 0)}g</span>
                </div>

                <button
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider text-slate-950 bg-amber-400 hover:bg-amber-300 active:scale-95 shadow-md shadow-amber-400/20 transition-all cursor-pointer"
                >
                  Awesome! Continue →
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
