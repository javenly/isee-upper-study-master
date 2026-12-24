import { VocabWord } from './types';

export type LiveGameMode = 'classic' | 'blitz' | 'survival' | 'gold_rush';

export type LiveTeamId = 'crimson' | 'azure' | 'golden' | 'emerald';

export interface LiveTeam {
  id: LiveTeamId;
  name: string;
  emoji: string;
  colorName: string;
  bgGradient: string;
  borderClass: string;
  textClass: string;
  score: number;
  memberIds: string[];
}

export interface LiveTeamLeaderboardEntry {
  teamId: LiveTeamId;
  name: string;
  emoji: string;
  colorName: string;
  bgGradient: string;
  score: number;
  rank: number;
  memberCount: number;
  topScholarName?: string;
  topScholarScore?: number;
}

export interface ChestReward {
  id?: number;
  title: string;
  emoji: string;
  gold: number;
  effect: string;
  badge?: string;
  color?: string;
  victimId?: string;
  stolenFrom?: string;
}

export interface MiniGameReward {
  id?: number | string;
  type?: 'chest' | 'wheel' | 'crystal' | 'supply' | 'resurrect';
  title: string;
  emoji: string;
  points?: number;
  gold?: number;
  effect: string;
  badge?: string;
  color?: string;
  victimId?: string;
  stolenFrom?: string;
  powerUp?: 'shield' | 'double_points' | 'fifty_fifty' | 'extra_life' | 'resurrect';
}

export interface LivePlayer {
  id: string;
  name: string;
  avatar: string;
  score: number;
  streak: number;
  currentAnswer: string | null;
  answeredAt: number | null; // timestamp ms
  isCorrect: boolean | null;
  roundScore: number;
  isHost: boolean;
  isBot?: boolean;
  // Team support
  teamId?: LiveTeamId;
  // Mode-specific states
  lives?: number;         // Survival mode (starts at 3)
  isEliminated?: boolean; // Survival mode (0 lives)
  gold?: number;          // Gold Quest mode
  pendingChest?: boolean; // Gold Quest interactive chest pending
  openedChestReward?: ChestReward;
  // Gamemode Mini-games & Power-ups
  pendingMiniGame?: 'chest' | 'wheel' | 'crystal' | 'supply' | 'resurrect' | false;
  lastMiniGameReward?: MiniGameReward;
  hasShield?: boolean;          // Shields streak or heart from 1 mistake
  doublePointsActive?: boolean; // Doubles next round points
  fiftyFiftyActive?: boolean;   // Zaps away 2 wrong answers on next question
  lastEffect?: string;          // e.g. "Steal +250g!", "Lost 1 Heart ❤️", "-200 XP Blitz Penalty"
}

export interface LiveQuestion {
  id: string;
  word: string;
  definition: string;
  partOfSpeech: string;
  correctAnswer: string;
  options: string[];
  example?: string;
  synonyms: string[];
}

export type LiveGameStatus = 
  | 'lobby'        // Players gathering in lobby with code
  | 'countdown'    // 3, 2, 1 starting
  | 'question'     // Question active, players answering
  | 'round_reveal' // Showing correct answer & points earned
  | 'leaderboard'  // Leaderboard standings after question
  | 'podium';      // Final game finished podium

export interface LivePublicQuestion {
  index: number;
  total: number;
  word: string;
  definition: string;
  partOfSpeech: string;
  options: string[];
  correctAnswer?: string; // Only populated during reveal/leaderboard/podium or for host
  synonyms?: string[];
  example?: string;
}

export interface LiveLeaderboardEntry {
  id: string;
  name: string;
  avatar: string;
  score: number;
  rank: number;
  streak: number;
  isHost: boolean;
  roundScore: number;
  teamId?: LiveTeamId;
  lives?: number;
  gold?: number;
  isEliminated?: boolean;
}

export interface LiveRoomState {
  code: string;
  hostId: string;
  hostName: string;
  setName: string;
  status: LiveGameStatus;
  gameMode: LiveGameMode;
  isTeamMode: boolean;
  teams?: Record<LiveTeamId, LiveTeam>;
  currentQuestionIndex: number;
  totalQuestions: number;
  timePerQuestion: number; // in seconds
  questionStartedAt: number;
  questionExpiresAt: number;
  countdownValue?: number;
  countdownExpiresAt?: number;
  players: Record<string, LivePlayer>;
  playerCount: number;
  answeredCount: number;
  currentQuestion?: LivePublicQuestion;
  roundResults?: {
    correctAnswer: string;
    synonyms: string[];
    playerDeltas: Record<string, { deltaScore: number; isCorrect: boolean; speedBonus: number; effect?: string }>;
    teamDeltas?: Record<LiveTeamId, number>;
  };
  leaderboard: LiveLeaderboardEntry[];
  teamLeaderboard?: LiveTeamLeaderboardEntry[];
  createdAt: number;
  lastActivity: number;
}
