import { 
  LivePlayer, 
  LiveQuestion, 
  LiveRoomState, 
  LiveLeaderboardEntry, 
  LiveGameStatus,
  LiveGameMode,
  LiveTeamId,
  LiveTeam,
  LiveTeamLeaderboardEntry
} from './live-types';
import { VocabWord } from './types';

export const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const TEAM_IDS: LiveTeamId[] = ['crimson', 'azure', 'golden', 'emerald'];

export const DEFAULT_TEAMS_CONFIG: Record<LiveTeamId, {
  name: string;
  emoji: string;
  colorName: string;
  bgGradient: string;
  borderClass: string;
  textClass: string;
}> = {
  crimson: {
    name: 'Crimson Phoenix',
    emoji: '🔥',
    colorName: 'rose',
    bgGradient: 'from-rose-500 to-red-600',
    borderClass: 'border-rose-400',
    textClass: 'text-rose-500',
  },
  azure: {
    name: 'Azure Kraken',
    emoji: '⚡',
    colorName: 'sky',
    bgGradient: 'from-sky-500 to-blue-600',
    borderClass: 'border-sky-400',
    textClass: 'text-sky-500',
  },
  golden: {
    name: 'Golden Griffin',
    emoji: '👑',
    colorName: 'amber',
    bgGradient: 'from-amber-400 to-yellow-600',
    borderClass: 'border-amber-400',
    textClass: 'text-amber-500',
  },
  emerald: {
    name: 'Emerald Viper',
    emoji: '🐍',
    colorName: 'emerald',
    bgGradient: 'from-emerald-500 to-green-600',
    borderClass: 'border-emerald-400',
    textClass: 'text-emerald-500',
  },
};

export function createInitialTeams(): Record<LiveTeamId, LiveTeam> {
  const teams: Partial<Record<LiveTeamId, LiveTeam>> = {};
  TEAM_IDS.forEach((id) => {
    const config = DEFAULT_TEAMS_CONFIG[id];
    teams[id] = {
      id,
      name: config.name,
      emoji: config.emoji,
      colorName: config.colorName,
      bgGradient: config.bgGradient,
      borderClass: config.borderClass,
      textClass: config.textClass,
      score: 0,
      memberIds: [],
    };
  });
  return teams as Record<LiveTeamId, LiveTeam>;
}

export const GAME_MODES_CATALOG: Record<LiveGameMode, {
  id: LiveGameMode;
  name: string;
  badge: string;
  icon: string;
  tagline: string;
  description: string;
  defaultTime: number;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  accentGradient: string;
}> = {
  classic: {
    id: 'classic',
    name: 'Lucky Spin Arena',
    badge: 'Prize Wheel 🎡',
    icon: '🎡',
    tagline: 'Spin the Wheel & Power Up!',
    description: 'Answer correctly to spin the Lucky Prize Wheel! Win 2X Multipliers, 50/50 Lasers, Shields, & Jackpots!',
    defaultTime: 15,
    badgeBg: 'bg-purple-500/15',
    badgeBorder: 'border-purple-400/40',
    badgeText: 'text-purple-400',
    accentGradient: 'from-purple-500 via-indigo-500 to-pink-500',
  },
  blitz: {
    id: 'blitz',
    name: 'Lightning Blitz',
    badge: 'Crystal Smash ⚡',
    icon: '⚡',
    tagline: 'Fast Reflexes & Crystal Smash',
    description: '7-Second Lightning Timer! Correct answers trigger Elemental Crystal Smash for explosive combo points!',
    defaultTime: 7,
    badgeBg: 'bg-amber-500/15',
    badgeBorder: 'border-amber-400/40',
    badgeText: 'text-amber-400',
    accentGradient: 'from-amber-400 via-orange-500 to-rose-600',
  },
  survival: {
    id: 'survival',
    name: 'Dungeon Survival',
    badge: 'Lives & Revival ❤️',
    icon: '❤️',
    tagline: 'Supply Drops & Ghost Resurrection',
    description: '3 Hearts! Answer right to loot Supply Drops (Heals, Bastion Shields). Eliminated ghosts can steal souls to resurrect!',
    defaultTime: 12,
    badgeBg: 'bg-rose-500/15',
    badgeBorder: 'border-rose-400/40',
    badgeText: 'text-rose-400',
    accentGradient: 'from-rose-500 via-pink-500 to-red-600',
  },
  gold_rush: {
    id: 'gold_rush',
    name: 'Gold Quest',
    badge: 'Treasure Chests 💰',
    icon: '💰',
    tagline: 'Mystery Chests & Gold Heists',
    description: 'Pick 1 of 3 Mystery Chests! Unlock Diamond Jackpots (+1,000g), Heists, Magnets, & Multipliers!',
    defaultTime: 14,
    badgeBg: 'bg-yellow-500/15',
    badgeBorder: 'border-yellow-400/40',
    badgeText: 'text-yellow-400',
    accentGradient: 'from-yellow-400 via-amber-500 to-orange-600',
  },
};

export interface ChestOption {
  id: number;
  title: string;
  emoji: string;
  gold: number;
  effect: string;
  badge: string;
  color: string;
  isSteal?: boolean;
}

export function generateChestRewards(leaderName?: string, leaderId?: string): [ChestOption, ChestOption, ChestOption] {
  const pool: ChestOption[] = [
    {
      id: 1,
      title: 'Diamond Jackpot!',
      emoji: '💎',
      gold: 1000,
      effect: '💎 DIAMOND JACKPOT! +1,000 Gold',
      badge: 'JACKPOT',
      color: 'from-cyan-400 to-blue-600',
    },
    {
      id: 2,
      title: 'Hefty Gold Bag!',
      emoji: '🪙',
      gold: 500,
      effect: '🪙 Gold Bag! +500 Gold',
      badge: 'BOUNTY',
      color: 'from-amber-400 to-yellow-600',
    },
    {
      id: 3,
      title: 'Treasure Magnet!',
      emoji: '🧲',
      gold: 750,
      effect: '🧲 Mega Magnet! +750 Gold',
      badge: 'MAGNET',
      color: 'from-purple-500 to-indigo-600',
    },
    {
      id: 4,
      title: 'Gilded Shield!',
      emoji: '🛡️',
      gold: 400,
      effect: '🛡️ Gilded Shield! +400 Gold & Immunity',
      badge: 'SHIELD',
      color: 'from-emerald-400 to-teal-600',
    },
    {
      id: 5,
      title: 'Double Multiplier!',
      emoji: '⚡',
      gold: 800,
      effect: '⚡ 2X MULTIPLIER! +800 Gold',
      badge: 'BOOST',
      color: 'from-amber-500 to-orange-600',
    },
  ];

  if (leaderName && leaderId) {
    pool.push({
      id: 6,
      title: `Heist from ${leaderName}!`,
      emoji: '🏴‍☠️',
      gold: 350,
      effect: `🏴‍☠️ Heist! Stole 350 Gold from ${leaderName}!`,
      badge: 'STEAL',
      color: 'from-rose-500 to-red-700',
      isSteal: true,
    });
  }

  const shuffled = shuffleArray(pool);
  return [shuffled[0], shuffled[1], shuffled[2]];
}

export interface WheelOption {
  id: number;
  title: string;
  emoji: string;
  points: number;
  effect: string;
  badge: string;
  color: string;
  powerUp?: 'shield' | 'double_points' | 'fifty_fifty';
}

export function generateWheelRewards(): WheelOption[] {
  return [
    {
      id: 1,
      title: 'Rainbow Jackpot!',
      emoji: '🌈',
      points: 1500,
      effect: '🌈 RAINBOW JACKPOT! +1,500 XP Surge!',
      badge: 'JACKPOT',
      color: 'from-fuchsia-500 via-pink-500 to-rose-500',
    },
    {
      id: 2,
      title: '2X Double Points!',
      emoji: '⚡',
      points: 800,
      effect: '⚡ 2X MULTIPLIER! Next round points doubled!',
      badge: '2X BOOST',
      color: 'from-amber-400 to-yellow-500',
      powerUp: 'double_points',
    },
    {
      id: 3,
      title: '50/50 Laser Beam!',
      emoji: '🎯',
      points: 600,
      effect: '🎯 50/50 LASER! 2 wrong answers zapped next round!',
      badge: '50/50 LASER',
      color: 'from-cyan-400 to-blue-600',
      powerUp: 'fifty_fifty',
    },
    {
      id: 4,
      title: 'Aegis Shield!',
      emoji: '🛡️',
      points: 700,
      effect: '🛡️ AEGIS SHIELD! Protects streak from 1 mistake!',
      badge: 'SHIELD',
      color: 'from-emerald-400 to-teal-600',
      powerUp: 'shield',
    },
    {
      id: 5,
      title: 'Rocket Boost!',
      emoji: '🚀',
      points: 1000,
      effect: '🚀 ROCKET OVERDRIVE! +1,000 XP blast!',
      badge: 'SPEED',
      color: 'from-violet-500 to-purple-600',
    },
    {
      id: 6,
      title: 'Gem Bounty!',
      emoji: '💎',
      points: 900,
      effect: '💎 GEM PURSE! +900 XP & Treasure trove!',
      badge: 'BOUNTY',
      color: 'from-sky-400 to-indigo-500',
    },
  ];
}

export interface CrystalOption {
  id: number;
  title: string;
  name: string;
  emoji: string;
  points: number;
  effect: string;
  badge: string;
  color: string;
  particles: string;
  type?: 'crystal';
}

export function generateCrystalRewards(): [CrystalOption, CrystalOption, CrystalOption] {
  const pool: CrystalOption[] = [
    {
      id: 1,
      title: 'Thunderbolt Crystal',
      name: 'Thunderbolt Crystal',
      emoji: '⚡',
      points: 1200,
      effect: '⚡ THUNDERBOLT SURGE! +1,200 XP Lightning Strike!',
      badge: 'LIGHTNING',
      color: 'from-amber-400 via-yellow-400 to-orange-500',
      particles: '⚡⚡⚡',
      type: 'crystal',
    },
    {
      id: 2,
      title: 'Cosmic Star Shard',
      name: 'Cosmic Star Shard',
      emoji: '🌀',
      points: 1500,
      effect: '🌀 COSMIC WARP! +1,500 XP Quantum Leap!',
      badge: 'COSMIC',
      color: 'from-purple-500 via-indigo-500 to-cyan-400',
      particles: '✨✨✨',
      type: 'crystal',
    },
    {
      id: 3,
      title: 'Inferno Core',
      name: 'Inferno Core',
      emoji: '🔥',
      points: 1100,
      effect: '🔥 INFERNO BLAST! +1,100 XP Blaze Attack!',
      badge: 'INFERNO',
      color: 'from-rose-500 via-red-500 to-amber-500',
      particles: '🔥🔥🔥',
      type: 'crystal',
    },
    {
      id: 4,
      title: 'Supernova Quartz',
      name: 'Supernova Quartz',
      emoji: '💥',
      points: 1350,
      effect: '💥 SUPERNOVA! +1,350 XP Shockwave blast!',
      badge: 'SUPERNOVA',
      color: 'from-fuchsia-500 to-pink-600',
      particles: '💥💥💥',
      type: 'crystal',
    },
  ];
  const shuffled = shuffleArray(pool);
  return [shuffled[0], shuffled[1], shuffled[2]];
}

export interface SurvivalOption {
  id: number;
  title: string;
  name: string;
  emoji: string;
  points: number;
  effect: string;
  badge: string;
  color: string;
  powerUp?: 'extra_life' | 'shield' | 'resurrect';
  type?: 'supply' | 'resurrect';
}

export function generateSurvivalRewards(): [SurvivalOption, SurvivalOption, SurvivalOption] {
  const pool: SurvivalOption[] = [
    {
      id: 1,
      title: 'Elixir of Life',
      name: 'Elixir of Life',
      emoji: '💖',
      points: 600,
      effect: '💖 HEART RESTORE! +1 Extra Heart (Up to 4 ❤️)!',
      badge: '+1 HEART',
      color: 'from-rose-400 via-pink-500 to-red-500',
      powerUp: 'extra_life',
      type: 'supply',
    },
    {
      id: 2,
      title: 'Bastion Iron Shield',
      name: 'Bastion Iron Shield',
      emoji: '🛡️',
      points: 750,
      effect: '🛡️ BASTION SHIELD! Blocks next mistake from losing a heart!',
      badge: 'SHIELD',
      color: 'from-emerald-400 via-teal-500 to-cyan-600',
      powerUp: 'shield',
      type: 'supply',
    },
    {
      id: 3,
      title: 'Berserk Potion',
      name: 'Berserk Potion',
      emoji: '🧪',
      points: 1200,
      effect: '🧪 BERSERK ELIXIR! +1,200 XP & Adrenaline Boost!',
      badge: 'BERSERK',
      color: 'from-purple-500 via-violet-600 to-indigo-600',
      type: 'supply',
    },
    {
      id: 4,
      title: 'Shadow Katana',
      name: 'Shadow Katana',
      emoji: '⚔️',
      points: 950,
      effect: '⚔️ SHADOW BLADE! +950 XP Precision Strike!',
      badge: 'WEAPON',
      color: 'from-amber-400 via-orange-500 to-rose-500',
      type: 'supply',
    },
  ];
  const shuffled = shuffleArray(pool);
  return [shuffled[0], shuffled[1], shuffled[2]];
}

export function generateGhostResurrectRewards(): [SurvivalOption, SurvivalOption, SurvivalOption] {
  const pool: SurvivalOption[] = [
    {
      id: 101,
      title: 'Soul Rebirth Gem',
      name: 'Soul Rebirth Gem',
      emoji: '💀',
      points: 500,
      effect: '💀 RESURRECTION! You stole a soul and returned to life with 1 Heart! ❤️',
      badge: 'RESURRECTED',
      color: 'from-emerald-500 via-teal-500 to-cyan-500',
      powerUp: 'resurrect',
      type: 'resurrect',
    },
    {
      id: 102,
      title: 'Poltergeist Urn',
      name: 'Poltergeist Urn',
      emoji: '👻',
      points: 800,
      effect: '👻 POLTERGEIST CURSE! +800 Ghost XP Haunt!',
      badge: 'GHOST XP',
      color: 'from-purple-500 to-indigo-600',
      type: 'resurrect',
    },
    {
      id: 103,
      title: 'Nether Shroud',
      name: 'Nether Shroud',
      emoji: '🔮',
      points: 700,
      effect: '🔮 NETHER SHROUD! +700 Phantom XP!',
      badge: 'NETHER',
      color: 'from-blue-500 to-violet-600',
      type: 'resurrect',
    },
  ];
  const shuffled = shuffleArray(pool);
  return [shuffled[0], shuffled[1], shuffled[2]];
}

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
  }
  return code;
}

export function shuffleArray<T>(arr: T[]): T[] {
  const result = [...arr];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function generateLiveQuestions(words: VocabWord[], count = 10): LiveQuestion[] {
  if (words.length === 0) return [];
  const selectedWords = shuffleArray(words).slice(0, Math.min(count, words.length));

  return selectedWords.map((word, qIdx) => {
    const correct = word.synonyms[0] || 'equivalent';
    
    // Pick 3 distractor synonyms from other words in the deck
    const otherSynonyms: string[] = [];
    words.forEach((w) => {
      if (w.id !== word.id && w.synonyms[0] && !otherSynonyms.includes(w.synonyms[0])) {
        otherSynonyms.push(w.synonyms[0]);
      }
    });

    const shuffledDistractors = shuffleArray(otherSynonyms).slice(0, 3);
    const allOptions = shuffleArray([correct, ...shuffledDistractors]);

    return {
      id: `lq-${qIdx}-${word.id}`,
      word: word.word,
      definition: word.definition,
      partOfSpeech: word.partOfSpeech,
      correctAnswer: correct,
      options: allOptions,
      example: word.example,
      synonyms: word.synonyms,
    };
  });
}

export function computeLeaderboard(players: Record<string, LivePlayer>): LiveLeaderboardEntry[] {
  const playerList = Object.values(players);
  const sorted = [...playerList].sort((a, b) => {
    // In survival mode, living players rank above eliminated ones
    if (a.isEliminated !== b.isEliminated) {
      return a.isEliminated ? 1 : -1;
    }
    return b.score - a.score;
  });

  return sorted.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    score: p.score,
    rank: idx + 1,
    streak: p.streak,
    isHost: p.isHost,
    roundScore: p.roundScore,
    teamId: p.teamId,
    lives: p.lives,
    gold: p.gold,
    isEliminated: p.isEliminated,
  }));
}

export function computeTeamLeaderboard(
  players: Record<string, LivePlayer>, 
  teams?: Record<LiveTeamId, LiveTeam>
): LiveTeamLeaderboardEntry[] {
  const currentTeams = teams || createInitialTeams();
  const playerList = Object.values(players);

  const teamStats: Record<LiveTeamId, { totalScore: number; memberCount: number; topScholarName?: string; topScholarScore: number }> = {
    crimson: { totalScore: 0, memberCount: 0, topScholarScore: -Infinity },
    azure: { totalScore: 0, memberCount: 0, topScholarScore: -Infinity },
    golden: { totalScore: 0, memberCount: 0, topScholarScore: -Infinity },
    emerald: { totalScore: 0, memberCount: 0, topScholarScore: -Infinity },
  };

  playerList.forEach((p) => {
    if (p.teamId && teamStats[p.teamId]) {
      teamStats[p.teamId].totalScore += p.score;
      teamStats[p.teamId].memberCount += 1;
      if (p.score > teamStats[p.teamId].topScholarScore) {
        teamStats[p.teamId].topScholarScore = p.score;
        teamStats[p.teamId].topScholarName = p.name;
      }
    }
  });

  const sortedTeams = TEAM_IDS.map((id) => {
    const config = currentTeams[id] || DEFAULT_TEAMS_CONFIG[id];
    const stats = teamStats[id];
    return {
      teamId: id,
      name: config.name,
      emoji: config.emoji,
      colorName: config.colorName,
      bgGradient: config.bgGradient,
      score: stats.totalScore,
      memberCount: stats.memberCount,
      topScholarName: stats.memberCount > 0 ? stats.topScholarName : undefined,
      topScholarScore: stats.memberCount > 0 ? stats.topScholarScore : undefined,
    };
  }).sort((a, b) => b.score - a.score);

  return sortedTeams.map((t, idx) => ({
    ...t,
    rank: idx + 1,
  }));
}

export function computePublicRoomState(
  room: {
    code: string;
    hostId: string;
    hostName: string;
    setName: string;
    status: LiveGameStatus;
    gameMode?: LiveGameMode;
    isTeamMode?: boolean;
    teams?: Record<LiveTeamId, LiveTeam>;
    currentQuestionIndex: number;
    totalQuestions: number;
    timePerQuestion: number;
    questionStartedAt: number;
    questionExpiresAt: number;
    countdownValue?: number;
    countdownExpiresAt?: number;
    players: Record<string, LivePlayer>;
    questions: LiveQuestion[];
    roundResults?: {
      correctAnswer: string;
      synonyms: string[];
      playerDeltas: Record<string, { deltaScore: number; isCorrect: boolean; speedBonus: number; effect?: string }>;
      teamDeltas?: Record<LiveTeamId, number>;
    };
    createdAt: number;
    lastActivity: number;
  },
  forPlayerId?: string
): LiveRoomState {
  const currentQ = room.questions[room.currentQuestionIndex];
  const isHost = forPlayerId === room.hostId;
  const isRevealed = ['round_reveal', 'leaderboard', 'podium'].includes(room.status);
  const leaderboard = computeLeaderboard(room.players);
  const isTeamMode = !!room.isTeamMode;
  const gameMode = room.gameMode || 'classic';
  const teamLeaderboard = isTeamMode ? computeTeamLeaderboard(room.players, room.teams) : undefined;
  const answeredCount = Object.values(room.players).filter((p) => p.currentAnswer !== null).length;

  return {
    code: room.code,
    hostId: room.hostId,
    hostName: room.hostName,
    setName: room.setName,
    status: room.status,
    gameMode,
    isTeamMode,
    teams: room.teams,
    currentQuestionIndex: room.currentQuestionIndex,
    totalQuestions: room.totalQuestions,
    timePerQuestion: room.timePerQuestion,
    questionStartedAt: room.questionStartedAt,
    questionExpiresAt: room.questionExpiresAt,
    countdownValue: room.countdownValue,
    countdownExpiresAt: room.countdownExpiresAt,
    players: room.players,
    playerCount: Object.keys(room.players).length,
    answeredCount,
    currentQuestion: currentQ
      ? {
          index: room.currentQuestionIndex,
          total: room.totalQuestions,
          word: currentQ.word,
          definition: currentQ.definition,
          partOfSpeech: currentQ.partOfSpeech,
          options: currentQ.options,
          correctAnswer: (isHost || isRevealed) ? currentQ.correctAnswer : undefined,
          synonyms: (isHost || isRevealed) ? currentQ.synonyms : undefined,
          example: (isHost || isRevealed) ? currentQ.example : undefined,
        }
      : undefined,
    roundResults: room.roundResults,
    leaderboard,
    teamLeaderboard,
    createdAt: room.createdAt,
    lastActivity: room.lastActivity,
  };
}
