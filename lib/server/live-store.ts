import { 
  LivePlayer, 
  LiveQuestion, 
  LiveRoomState, 
  LiveGameStatus, 
  LiveGameMode,
  LiveTeamId,
  LiveTeam,
  ChestReward,
  MiniGameReward
} from '../live-types';
import { VocabWord } from '../types';
import { 
  computePublicRoomState, 
  createInitialTeams, 
  TEAM_IDS, 
  GAME_MODES_CATALOG,
  generateChestRewards,
  generateWheelRewards,
  generateCrystalRewards,
  generateSurvivalRewards,
  generateGhostResurrectRewards
} from '../live-utils';

export interface InternalRoom {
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
  listeners: Map<string, (state: LiveRoomState) => void>;
  timerTimeout?: NodeJS.Timeout;
}

// Global in-memory storage to survive across route requests in Node.js
declare global {
  var _vocabMasterLiveRooms: Map<string, InternalRoom> | undefined;
}

const rooms: Map<string, InternalRoom> = globalThis._vocabMasterLiveRooms || new Map();
if (!globalThis._vocabMasterLiveRooms) {
  globalThis._vocabMasterLiveRooms = rooms;
}

// Generate human-friendly 6-character room codes
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
  }
  if (rooms.has(code)) {
    return generateRoomCode();
  }
  return code;
}

// Shuffle helper
function shuffleArray<T>(arr: T[]): T[] {
  const result = [...arr];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Helper to find team with fewest members
function getBalancedTeam(players: Record<string, LivePlayer>): LiveTeamId {
  const counts: Record<LiveTeamId, number> = {
    crimson: 0,
    azure: 0,
    golden: 0,
    emerald: 0,
  };
  Object.values(players).forEach((p) => {
    if (p.teamId && counts[p.teamId] !== undefined) {
      counts[p.teamId] += 1;
    }
  });

  let minTeam: LiveTeamId = 'crimson';
  let minCount = Infinity;
  for (const tid of TEAM_IDS) {
    if (counts[tid] < minCount) {
      minCount = counts[tid];
      minTeam = tid;
    }
  }
  return minTeam;
}

// Recalculate team scores from member points
function recalculateTeamScores(room: InternalRoom): void {
  if (!room.teams) return;
  TEAM_IDS.forEach((id) => {
    if (room.teams![id]) {
      room.teams![id].score = Object.values(room.players)
        .filter((p) => p.teamId === id)
        .reduce((acc, p) => acc + p.score, 0);
    }
  });
}

// Generate multiple-choice questions from a vocabulary word list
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

// Build sanitized public room state
export function getPublicRoomState(room: InternalRoom, forPlayerId?: string): LiveRoomState {
  return computePublicRoomState(room, forPlayerId);
}

// Broadcast room state to all registered listeners
export function broadcastRoom(code: string): void {
  const room = rooms.get(code);
  if (!room) return;

  room.lastActivity = Date.now();
  room.listeners.forEach((listener, playerId) => {
    try {
      listener(getPublicRoomState(room, playerId));
    } catch {
      // Ignore defunct listener
    }
  });
}

// Create a new room
export function createRoom(params: {
  hostId: string;
  hostName: string;
  hostAvatar: string;
  words: VocabWord[];
  setName: string;
  gameMode?: LiveGameMode;
  isTeamMode?: boolean;
  timePerQuestion?: number;
  questionCount?: number;
  code?: string;
}): InternalRoom {
  const code = (params.code && params.code.trim().toUpperCase()) || generateRoomCode();
  const gameMode: LiveGameMode = params.gameMode || 'classic';
  const defaultTime = GAME_MODES_CATALOG[gameMode]?.defaultTime || 15;
  const timePerQuestion = params.timePerQuestion || defaultTime;
  const isTeamMode = !!params.isTeamMode;
  const teams = isTeamMode ? createInitialTeams() : undefined;
  const questions = generateLiveQuestions(params.words, params.questionCount || 10);

  const hostTeamId: LiveTeamId = 'crimson';

  const room: InternalRoom = {
    code,
    hostId: params.hostId,
    hostName: params.hostName,
    setName: params.setName,
    status: 'lobby',
    gameMode,
    isTeamMode,
    teams,
    currentQuestionIndex: 0,
    totalQuestions: questions.length,
    timePerQuestion,
    questionStartedAt: 0,
    questionExpiresAt: 0,
    players: {
      [params.hostId]: {
        id: params.hostId,
        name: params.hostName,
        avatar: params.hostAvatar,
        score: 0,
        streak: 0,
        currentAnswer: null,
        answeredAt: null,
        isCorrect: null,
        roundScore: 0,
        isHost: true,
        teamId: isTeamMode ? hostTeamId : undefined,
        lives: gameMode === 'survival' ? 3 : undefined,
        isEliminated: false,
        gold: gameMode === 'gold_rush' ? 0 : undefined,
        pendingChest: false,
      },
    },
    questions,
    createdAt: Date.now(),
    lastActivity: Date.now(),
    listeners: new Map(),
  };

  rooms.set(code, room);
  return room;
}

// Get room by code (case insensitive)
export function getRoom(code: string): InternalRoom | undefined {
  const cleaned = code.trim().toUpperCase();
  const room = rooms.get(cleaned);
  if (room) {
    checkAndUpdateRoomState(room);
  }
  return room;
}

// Join room
export function joinRoom(
  code: string, 
  playerId: string, 
  playerName: string, 
  playerAvatar: string, 
  requestedTeamId?: LiveTeamId
): InternalRoom {
  const room = getRoom(code);
  if (!room) {
    throw new Error('Room not found. Please verify your 6-digit code.');
  }

  if (room.status !== 'lobby') {
    // If game has already started, allow re-joining if previously in room
    if (!room.players[playerId]) {
      throw new Error('This live game has already started! Please wait for the next game.');
    }
  }

  if (!room.players[playerId]) {
    const assignedTeamId = room.isTeamMode 
      ? (requestedTeamId && TEAM_IDS.includes(requestedTeamId) ? requestedTeamId : getBalancedTeam(room.players))
      : undefined;

    room.players[playerId] = {
      id: playerId,
      name: playerName || 'Scholar',
      avatar: playerAvatar || '🎓',
      score: 0,
      streak: 0,
      currentAnswer: null,
      answeredAt: null,
      isCorrect: null,
      roundScore: 0,
      isHost: false,
      teamId: assignedTeamId,
      lives: room.gameMode === 'survival' ? 3 : undefined,
      isEliminated: false,
      gold: room.gameMode === 'gold_rush' ? 0 : undefined,
      pendingChest: false,
    };
  }

  broadcastRoom(room.code);
  return room;
}

// Switch player team
export function switchTeam(code: string, playerId: string, teamId: LiveTeamId): InternalRoom {
  const room = getRoom(code);
  if (!room) throw new Error('Room not found');
  if (!TEAM_IDS.includes(teamId)) throw new Error('Invalid team selection');

  const player = room.players[playerId];
  if (player) {
    player.teamId = teamId;
    recalculateTeamScores(room);
    broadcastRoom(room.code);
  }
  return room;
}

// Auto-balance all players into teams evenly
export function autoBalanceTeams(code: string, hostId: string): InternalRoom {
  const room = getRoom(code);
  if (!room) throw new Error('Room not found');
  if (room.hostId !== hostId) throw new Error('Only the host can balance teams');

  const playerList = Object.values(room.players);
  playerList.forEach((p, idx) => {
    p.teamId = TEAM_IDS[idx % TEAM_IDS.length];
  });

  recalculateTeamScores(room);
  broadcastRoom(room.code);
  return room;
}

// Update lobby settings (Game Mode, Team Mode toggle, time per question)
export function updateRoomSettings(
  code: string, 
  hostId: string, 
  settings: {
    gameMode?: LiveGameMode;
    isTeamMode?: boolean;
    timePerQuestion?: number;
    questionCount?: number;
  }
): InternalRoom {
  const room = getRoom(code);
  if (!room) throw new Error('Room not found');
  if (room.hostId !== hostId) throw new Error('Only the host can modify settings');
  if (room.status !== 'lobby') throw new Error('Settings can only be changed in lobby');

  if (settings.gameMode && settings.gameMode !== room.gameMode) {
    room.gameMode = settings.gameMode;
    room.timePerQuestion = GAME_MODES_CATALOG[settings.gameMode]?.defaultTime || room.timePerQuestion;
    // Reset player mode stats
    Object.values(room.players).forEach((p) => {
      p.lives = room.gameMode === 'survival' ? 3 : undefined;
      p.isEliminated = false;
      p.gold = room.gameMode === 'gold_rush' ? 0 : undefined;
      p.pendingChest = false;
      p.openedChestReward = undefined;
    });
  }

  if (settings.timePerQuestion !== undefined) {
    room.timePerQuestion = Math.max(5, Math.min(60, Number(settings.timePerQuestion)));
  }

  if (settings.isTeamMode !== undefined && settings.isTeamMode !== room.isTeamMode) {
    room.isTeamMode = settings.isTeamMode;
    if (room.isTeamMode) {
      room.teams = createInitialTeams();
      // Distribute existing players into teams
      Object.values(room.players).forEach((p, idx) => {
        p.teamId = TEAM_IDS[idx % TEAM_IDS.length];
      });
      recalculateTeamScores(room);
    } else {
      room.teams = undefined;
      Object.values(room.players).forEach((p) => {
        p.teamId = undefined;
      });
    }
  }

  broadcastRoom(room.code);
  return room;
}

// Kick player
export function kickPlayer(code: string, hostId: string, targetPlayerId: string): InternalRoom {
  const room = getRoom(code);
  if (!room) throw new Error('Room not found');
  if (room.hostId !== hostId) throw new Error('Only the host can kick players');
  if (targetPlayerId === hostId) throw new Error('Host cannot kick themselves');

  delete room.players[targetPlayerId];
  room.listeners.delete(targetPlayerId);
  recalculateTeamScores(room);
  broadcastRoom(room.code);
  return room;
}

// Start game: launches Question 1 directly for immediate synchronization
export function startGame(code: string, hostId: string): InternalRoom {
  const room = getRoom(code);
  if (!room) throw new Error('Room not found');
  if (room.hostId !== hostId) throw new Error('Only the host can start the game');

  if (room.timerTimeout) clearTimeout(room.timerTimeout);
  room.currentQuestionIndex = 0;
  
  // Re-verify mode-specific player states on start
  Object.values(room.players).forEach((p) => {
    p.score = 0;
    p.streak = 0;
    p.lives = room.gameMode === 'survival' ? 3 : undefined;
    p.isEliminated = false;
    p.gold = room.gameMode === 'gold_rush' ? 0 : undefined;
    p.roundScore = 0;
    p.currentAnswer = null;
    p.isCorrect = null;
    p.lastEffect = undefined;
    p.pendingChest = false;
    p.openedChestReward = undefined;
  });

  recalculateTeamScores(room);
  launchQuestion(room);
  return room;
}

// Internal: launch current question
export function launchQuestion(room: InternalRoom): void {
  if (room.timerTimeout) clearTimeout(room.timerTimeout);
  room.status = 'question';
  room.countdownValue = undefined;
  room.countdownExpiresAt = undefined;
  room.questionStartedAt = Date.now();
  // 3s intro countdown + configured seconds to answer
  room.questionExpiresAt = Date.now() + (room.timePerQuestion + 3) * 1000;
  room.roundResults = undefined;

  // Reset player answers, rewards, and mini-game states for this question
  Object.values(room.players).forEach((p) => {
    p.currentAnswer = null;
    p.answeredAt = null;
    p.isCorrect = null;
    p.roundScore = 0;
    p.pendingChest = false;
    p.openedChestReward = undefined;
    p.pendingMiniGame = false;
    p.lastMiniGameReward = undefined;
  });

  broadcastRoom(room.code);

  // Schedule auto-answer for bots
  const currentQ = room.questions[room.currentQuestionIndex];
  if (currentQ) {
    Object.values(room.players).forEach((p) => {
      if (p.isBot) {
        const maxBotTime = Math.max(2, room.timePerQuestion - 2);
        const delayMs = 1200 + Math.random() * (maxBotTime * 1000);
        setTimeout(() => {
          if (room.status === 'question') {
            const shouldBeCorrect = Math.random() < 0.8;
            const answer = shouldBeCorrect 
              ? currentQ.correctAnswer 
              : currentQ.options.find((o) => o !== currentQ.correctAnswer) || currentQ.correctAnswer;
            submitAnswer(room.code, p.id, answer);
          }
        }, delayMs);
      }
    });
  }

  // Clear previous timer and set expiry timer
  if (room.timerTimeout) clearTimeout(room.timerTimeout);
  room.timerTimeout = setTimeout(() => {
    if (room.status === 'question') {
      finalizeQuestion(room);
    }
  }, (room.timePerQuestion + 3) * 1000 + 400);
}

// Submit answer for player
export function submitAnswer(code: string, playerId: string, answer: string): InternalRoom {
  const room = getRoom(code);
  if (!room) throw new Error('Room not found');
  if (room.status !== 'question') return room;

  const player = room.players[playerId];
  if (!player || player.currentAnswer !== null) return room;

  const currentQ = room.questions[room.currentQuestionIndex];
  if (!currentQ) return room;

  player.currentAnswer = answer;
  player.answeredAt = Date.now();

  const isCorrect = 
    answer.toLowerCase().trim() === currentQ.correctAnswer.toLowerCase().trim() ||
    Boolean(currentQ.synonyms && currentQ.synonyms.some((s) => s.toLowerCase().trim() === answer.toLowerCase().trim()));
  player.isCorrect = isCorrect;
  let effectMsg = '';

  // Check 2X multiplier buff from previous round
  const multiplier = player.doublePointsActive && isCorrect ? 2 : 1;
  if (player.doublePointsActive && isCorrect) {
    player.doublePointsActive = false;
  }

  if (room.gameMode === 'blitz') {
    if (isCorrect) {
      const elapsedMs = Math.max(0, player.answeredAt - room.questionStartedAt);
      const totalMs = room.timePerQuestion * 1000;
      const remainingFraction = Math.max(0, (totalMs - elapsedMs) / totalMs);
      const speedBonus = Math.round(remainingFraction * 1000); // double speed bonus
      const streakBonus = Math.min(player.streak * 75, 300);
      const roundPoints = (1000 + speedBonus + streakBonus) * multiplier;
      player.roundScore = roundPoints;
      player.score += roundPoints;
      player.streak += 1;
      player.pendingMiniGame = 'crystal';
      effectMsg = multiplier > 1 
        ? `⚡ 2X OVERDRIVE! +${roundPoints} XP! Smash a Crystal!`
        : `⚡ Lightning Speed! +${roundPoints} XP! Smash a Crystal!`;

      if (player.isBot) {
        setTimeout(() => {
          if (room.status === 'question' && player.pendingMiniGame === 'crystal') {
            const crystals = generateCrystalRewards();
            const chosen = crystals[Math.floor(Math.random() * crystals.length)];
            claimMiniGameReward(room.code, player.id, { ...chosen, type: 'crystal' });
          }
        }, 1500);
      }
    } else {
      player.roundScore = 0;
      player.streak = 0;
      if (player.hasShield) {
        player.hasShield = false;
        effectMsg = `🛡️ Aegis Shield blocked the -200 XP Blitz Penalty!`;
      } else {
        player.score = Math.max(0, player.score - 200);
        effectMsg = `-200 XP Blitz Penalty ⚡`;
      }
    }
  } else if (room.gameMode === 'survival') {
    if (isCorrect) {
      const elapsedMs = Math.max(0, player.answeredAt - room.questionStartedAt);
      const totalMs = room.timePerQuestion * 1000;
      const remainingFraction = Math.max(0, (totalMs - elapsedMs) / totalMs);
      const speedBonus = Math.round(remainingFraction * 500);
      const streakBonus = Math.min(player.streak * 50, 250);
      const roundPoints = (1000 + speedBonus + streakBonus) * multiplier;
      player.roundScore = roundPoints;
      player.score += roundPoints;
      player.streak += 1;

      if (player.isEliminated) {
        player.pendingMiniGame = 'resurrect';
        effectMsg = `Ghost Answer! Pick a Soul Crypt to Revive! 💀`;
        if (player.isBot) {
          setTimeout(() => {
            if (room.status === 'question' && player.pendingMiniGame === 'resurrect') {
              const crypts = generateGhostResurrectRewards();
              claimMiniGameReward(room.code, player.id, { ...crypts[0], type: 'resurrect' });
            }
          }, 1500);
        }
      } else {
        player.pendingMiniGame = 'supply';
        effectMsg = `Survived! +${roundPoints} XP! Loot the Supply Drop! 📦`;
        if (player.isBot) {
          setTimeout(() => {
            if (room.status === 'question' && player.pendingMiniGame === 'supply') {
              const supplies = generateSurvivalRewards();
              const chosen = supplies[Math.floor(Math.random() * supplies.length)];
              claimMiniGameReward(room.code, player.id, { ...chosen, type: 'supply' });
            }
          }, 1500);
        }
      }
    } else {
      player.roundScore = 0;
      player.streak = 0;
      if (player.hasShield) {
        player.hasShield = false;
        effectMsg = `🛡️ Bastion Shield absorbed the damage! Heart preserved! ❤️`;
      } else {
        player.lives = Math.max(0, (player.lives ?? 3) - 1);
        if (player.lives === 0) {
          player.isEliminated = true;
          effectMsg = `Out of Hearts! Ghost Rebirth Mode 👻`;
        } else {
          effectMsg = `-1 Heart Lost! (${player.lives} Left) 💔`;
        }
      }
    }
  } else if (room.gameMode === 'gold_rush') {
    if (isCorrect) {
      const elapsedMs = Math.max(0, player.answeredAt - room.questionStartedAt);
      const totalMs = room.timePerQuestion * 1000;
      const remainingFraction = Math.max(0, (totalMs - elapsedMs) / totalMs);
      const speedBonus = Math.round(remainingFraction * 400);

      const roundPoints = (1000 + speedBonus) * multiplier;
      player.roundScore = roundPoints;
      player.score += roundPoints;
      player.streak += 1;
      player.pendingChest = true;
      player.pendingMiniGame = 'chest';
      effectMsg = `Correct! Pick a Mystery Chest! 🎁`;

      if (player.isBot) {
        setTimeout(() => {
          if (room.status === 'question' && player.pendingChest) {
            const leader = Object.values(room.players).find(p => p.id !== player.id && (p.gold ?? 0) > 200);
            const chests = generateChestRewards(leader?.name, leader?.id);
            const chosen = chests[Math.floor(Math.random() * chests.length)];
            claimMiniGameReward(room.code, player.id, {
              ...chosen,
              type: 'chest',
              points: chosen.gold,
              victimId: chosen.isSteal ? leader?.id : undefined,
              stolenFrom: chosen.isSteal ? leader?.name : undefined,
            });
          }
        }, 1500);
      }
    } else {
      player.roundScore = 0;
      player.streak = 0;
      player.pendingChest = false;
      player.pendingMiniGame = false;
      effectMsg = `Chest Locked! 🔒`;
    }
  } else {
    // Classic Arena -> Lucky Prize Wheel
    if (isCorrect) {
      const elapsedMs = Math.max(0, player.answeredAt - room.questionStartedAt);
      const totalMs = room.timePerQuestion * 1000;
      const remainingFraction = Math.max(0, (totalMs - elapsedMs) / totalMs);
      const speedBonus = Math.round(remainingFraction * 500);
      const streakBonus = Math.min(player.streak * 50, 250);
      const roundPoints = (1000 + speedBonus + streakBonus) * multiplier;
      player.roundScore = roundPoints;
      player.score += roundPoints;
      player.streak += 1;
      player.pendingMiniGame = 'wheel';
      effectMsg = multiplier > 1
        ? `⚡ 2X SURGE! +${roundPoints} XP! Spin the Lucky Wheel! 🎡`
        : `+${roundPoints} XP! Spin the Lucky Prize Wheel! 🎡`;

      if (player.isBot) {
        setTimeout(() => {
          if (room.status === 'question' && player.pendingMiniGame === 'wheel') {
            const wheels = generateWheelRewards();
            const chosen = wheels[Math.floor(Math.random() * wheels.length)];
            claimMiniGameReward(room.code, player.id, { ...chosen, type: 'wheel' });
          }
        }, 1500);
      }
    } else {
      player.roundScore = 0;
      if (player.hasShield) {
        player.hasShield = false;
        effectMsg = `🛡️ Aegis Shield preserved your streak!`;
      } else {
        player.streak = 0;
        effectMsg = `Incorrect`;
      }
    }
  }

  player.lastEffect = effectMsg;
  recalculateTeamScores(room);
  broadcastRoom(room.code);

  // Guarantee human player has ample time (at least 14s) to enjoy interactive mini-game
  if (isCorrect && !player.isBot) {
    const now = Date.now();
    const currentExpiry = room.questionExpiresAt ?? (now + 5000);
    const remainingMs = currentExpiry - now;
    if (remainingMs < 14000) {
      room.questionExpiresAt = now + 14000;
      if (room.timerTimeout) clearTimeout(room.timerTimeout);
      room.timerTimeout = setTimeout(() => {
        if (room.status === 'question') {
          finalizeQuestion(room);
        }
      }, 14500);
    }
  }

  // Only conclude round early if ALL players have answered AND all correct players have completed their mini-games
  const allAnswered = Object.values(room.players).every((p) => p.currentAnswer !== null);
  const anyPendingMiniGames = Object.values(room.players).some(
    (p) => p.isCorrect && (Boolean(p.pendingMiniGame) || Boolean(p.pendingChest))
  );

  if (allAnswered && !anyPendingMiniGames) {
    if (room.timerTimeout) clearTimeout(room.timerTimeout);
    room.timerTimeout = setTimeout(() => {
      if (room.status === 'question') {
        finalizeQuestion(room);
      }
    }, 2500);
  }

  return room;
}

// Universal mini-game reward claim handler across all modes
export function claimMiniGameReward(
  code: string,
  playerId: string,
  reward: MiniGameReward
): InternalRoom {
  const room = getRoom(code);
  if (!room) throw new Error('Room not found');
  const player = room.players[playerId];
  if (!player) return room;

  player.pendingChest = false;
  player.pendingMiniGame = false;
  player.lastMiniGameReward = reward;

  // Handle gold or points reward
  if (reward.gold) {
    player.gold = (player.gold ?? 0) + reward.gold;
    player.score += reward.gold;
    player.roundScore += reward.gold;
    player.openedChestReward = {
      title: reward.title,
      emoji: reward.emoji,
      gold: reward.gold,
      effect: reward.effect,
      badge: reward.badge,
      color: reward.color,
      victimId: reward.victimId,
      stolenFrom: reward.stolenFrom,
    };
  }

  if (reward.points) {
    player.score += reward.points;
    player.roundScore += reward.points;
  }

  // Handle special power-ups
  if (reward.powerUp === 'shield') {
    player.hasShield = true;
  } else if (reward.powerUp === 'double_points') {
    player.doublePointsActive = true;
  } else if (reward.powerUp === 'fifty_fifty') {
    player.fiftyFiftyActive = true;
  } else if (reward.powerUp === 'extra_life') {
    player.lives = Math.min(4, (player.lives ?? 3) + 1);
    player.isEliminated = false;
  } else if (reward.powerUp === 'resurrect') {
    player.lives = 1;
    player.isEliminated = false;
  }

  player.lastEffect = reward.effect;

  // Handle steals
  if (reward.victimId && room.players[reward.victimId]) {
    const victim = room.players[reward.victimId];
    const amount = reward.gold || reward.points || 0;
    if (victim.gold !== undefined) {
      const stolenGold = Math.min(amount, victim.gold);
      victim.gold = Math.max(0, victim.gold - stolenGold);
    }
    const stolenPts = Math.min(amount, victim.score);
    victim.score = Math.max(0, victim.score - stolenPts);
  }

  recalculateTeamScores(room);
  broadcastRoom(room.code);

  // Check if all players have answered AND all pending mini-games have now been claimed
  const allAnswered = Object.values(room.players).every((p) => p.currentAnswer !== null);
  const anyPendingMiniGames = Object.values(room.players).some(
    (p) => p.isCorrect && (Boolean(p.pendingMiniGame) || Boolean(p.pendingChest))
  );

  if (allAnswered && !anyPendingMiniGames) {
    if (room.timerTimeout) clearTimeout(room.timerTimeout);
    room.timerTimeout = setTimeout(() => {
      if (room.status === 'question') {
        finalizeQuestion(room);
      }
    }, 2500);
  }

  return room;
}

// Backward compatibility for Gold Quest
export function openPlayerChest(
  code: string,
  playerId: string,
  reward: ChestReward
): InternalRoom {
  return claimMiniGameReward(code, playerId, {
    ...reward,
    type: 'chest',
    points: reward.gold,
  });
}

// Finalize question and show reveal
export function finalizeQuestion(room: InternalRoom): void {
  if (room.timerTimeout) clearTimeout(room.timerTimeout);
  room.status = 'round_reveal';
  room.countdownValue = undefined;
  room.countdownExpiresAt = undefined;
  const currentQ = room.questions[room.currentQuestionIndex];
  if (!currentQ) return;

  // Auto-resolve any pending mini-games for players who didn't pick before timeout
  Object.values(room.players).forEach((p) => {
    if (p.pendingChest || p.pendingMiniGame) {
      if (room.gameMode === 'gold_rush') {
        const chests = generateChestRewards();
        claimMiniGameReward(room.code, p.id, { ...chests[0], type: 'chest', points: chests[0].gold });
      } else if (room.gameMode === 'classic') {
        const wheels = generateWheelRewards();
        claimMiniGameReward(room.code, p.id, { ...wheels[0], type: 'wheel' });
      } else if (room.gameMode === 'blitz') {
        const crystals = generateCrystalRewards();
        claimMiniGameReward(room.code, p.id, { ...crystals[0], type: 'crystal' });
      } else if (room.gameMode === 'survival') {
        if (p.isEliminated) {
          const crypts = generateGhostResurrectRewards();
          claimMiniGameReward(room.code, p.id, { ...crypts[0], type: 'resurrect' });
        } else {
          const supplies = generateSurvivalRewards();
          claimMiniGameReward(room.code, p.id, { ...supplies[0], type: 'supply' });
        }
      }
    }
  });

  // Handle players who timed out
  Object.values(room.players).forEach((p) => {
    if (p.currentAnswer === null) {
      p.roundScore = 0;
      p.streak = 0;
      p.isCorrect = false;
      if (room.gameMode === 'survival') {
        p.lives = Math.max(0, (p.lives ?? 3) - 1);
        if (p.lives === 0) p.isEliminated = true;
        p.lastEffect = p.lives === 0 ? 'Out of Hearts! Ghost Mode 👻' : `-1 Heart Time-out! (${p.lives} Left) 💔`;
      } else if (room.gameMode === 'blitz') {
        p.score = Math.max(0, p.score - 200);
        p.lastEffect = '-200 XP Blitz Time-out ⚡';
      } else {
        p.lastEffect = 'Time-out ⏱️';
      }
    }
  });

  recalculateTeamScores(room);

  const playerDeltas: Record<string, { deltaScore: number; isCorrect: boolean; speedBonus: number; effect?: string }> = {};
  const teamDeltas: Partial<Record<LiveTeamId, number>> = {
    crimson: 0,
    azure: 0,
    golden: 0,
    emerald: 0,
  };

  Object.values(room.players).forEach((p) => {
    playerDeltas[p.id] = {
      deltaScore: p.roundScore,
      isCorrect: !!p.isCorrect,
      speedBonus: p.roundScore > 1000 ? p.roundScore - 1000 : 0,
      effect: p.lastEffect,
    };

    if (p.teamId && teamDeltas[p.teamId] !== undefined) {
      teamDeltas[p.teamId]! += p.roundScore;
    }
  });

  room.roundResults = {
    correctAnswer: currentQ.correctAnswer,
    synonyms: currentQ.synonyms,
    playerDeltas,
    teamDeltas: room.isTeamMode ? (teamDeltas as Record<LiveTeamId, number>) : undefined,
  };

  broadcastRoom(room.code);
}

// Auto-advance or sync room state if timestamps expired (handles serverless freezes)
export function checkAndUpdateRoomState(room: InternalRoom): void {
  const now = Date.now();

  // If room is ever in legacy countdown status, immediately transition to question
  if (room.status === 'countdown') {
    launchQuestion(room);
  }

  // If question timer expired, automatically finalize question
  if (room.status === 'question' && room.questionExpiresAt && now >= room.questionExpiresAt) {
    finalizeQuestion(room);
  }
}

// Advance to next phase
export function advanceGame(code: string, hostId: string): InternalRoom {
  const room = getRoom(code);
  if (!room) throw new Error('Room not found');
  if (room.hostId !== hostId) throw new Error('Only the host can advance the game');

  if (room.timerTimeout) clearTimeout(room.timerTimeout);

  if (room.status === 'question') {
    finalizeQuestion(room);
  } else if (room.status === 'round_reveal') {
    room.status = 'leaderboard';
    broadcastRoom(room.code);
  } else if (room.status === 'leaderboard') {
    if (room.currentQuestionIndex + 1 < room.totalQuestions) {
      room.currentQuestionIndex += 1;
      launchQuestion(room);
    } else {
      room.status = 'podium';
      broadcastRoom(room.code);
    }
  } else if (room.status === 'countdown') {
    launchQuestion(room);
  }

  return room;
}

// Direct question launch for host action
export function launchQuestionDirect(code: string, hostId: string): InternalRoom {
  const room = getRoom(code);
  if (!room) throw new Error('Room not found');
  if (room.hostId !== hostId) throw new Error('Only the host can launch questions');

  launchQuestion(room);
  return room;
}

// Subscribe to room updates (SSE)
export function subscribeToRoom(code: string, playerId: string, listener: (state: LiveRoomState) => void): () => void {
  const room = getRoom(code);
  if (!room) throw new Error('Room not found');

  room.listeners.set(playerId, listener);

  // Send initial state immediately
  listener(getPublicRoomState(room, playerId));

  // Return unsubscribe cleanup function
  return () => {
    room.listeners.delete(playerId);
  };
}

// Player leaves room
export function leaveRoom(code: string, playerId: string): void {
  const room = getRoom(code);
  if (!room) return;

  room.listeners.delete(playerId);
  if (playerId !== room.hostId) {
    delete room.players[playerId];
  }

  recalculateTeamScores(room);

  // Only delete room if it has been inactive for more than 30 minutes
  const now = Date.now();
  if (Object.keys(room.players).length === 0 && now - room.lastActivity > 30 * 60 * 1000) {
    if (room.timerTimeout) clearTimeout(room.timerTimeout);
    rooms.delete(room.code);
  } else {
    broadcastRoom(room.code);
  }
}
