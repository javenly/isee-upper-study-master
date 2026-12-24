'use client';

import type { Peer, DataConnection } from 'peerjs';
import { 
  LivePlayer, 
  LiveQuestion, 
  LiveRoomState, 
  LiveGameMode, 
  LiveTeamId, 
  LiveTeam,
  ChestReward,
  MiniGameReward
} from './live-types';
import { VocabWord } from './types';
import { 
  computePublicRoomState, 
  generateLiveQuestions, 
  createInitialTeams, 
  TEAM_IDS, 
  GAME_MODES_CATALOG,
  generateChestRewards,
  generateWheelRewards,
  generateCrystalRewards,
  generateSurvivalRewards,
  generateGhostResurrectRewards
} from './live-utils';

export type P2PMessage =
  | { type: 'JOIN'; player: { id: string; name: string; avatar: string; teamId?: LiveTeamId } }
  | { type: 'ROOM_STATE'; room: LiveRoomState }
  | { type: 'SUBMIT_ANSWER'; playerId: string; answer: string }
  | { type: 'OPEN_CHEST'; playerId: string; reward: ChestReward }
  | { type: 'CLAIM_MINI_GAME'; playerId: string; reward: MiniGameReward }
  | { type: 'SWITCH_TEAM'; playerId: string; teamId: LiveTeamId }
  | { type: 'AUTO_BALANCE_TEAMS' }
  | { type: 'UPDATE_SETTINGS'; settings: { gameMode?: LiveGameMode; isTeamMode?: boolean; timePerQuestion?: number } }
  | { type: 'LEAVE'; playerId: string }
  | { type: 'KICK'; targetPlayerId: string }
  | { type: 'PING' }
  | { type: 'PONG' };

const PEER_PREFIX = 'vcm-';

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

export class P2PHostSession {
  public code: string;
  private peer: Peer | null = null;
  private connections: Map<string, DataConnection> = new Map();
  private onStateChange: (state: LiveRoomState) => void;
  private timerTimeout: NodeJS.Timeout | null = null;
  private countdownInterval: NodeJS.Timeout | null = null;

  public internalRoom: {
    code: string;
    hostId: string;
    hostName: string;
    setName: string;
    status: LiveRoomState['status'];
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
    roundResults?: LiveRoomState['roundResults'];
    createdAt: number;
    lastActivity: number;
  };

  constructor(
    code: string,
    params: {
      hostId: string;
      hostName: string;
      hostAvatar: string;
      setName: string;
      words: VocabWord[];
      gameMode?: LiveGameMode;
      isTeamMode?: boolean;
      timePerQuestion?: number;
      questionCount?: number;
    },
    onStateChange: (state: LiveRoomState) => void
  ) {
    this.code = code.toUpperCase();
    this.onStateChange = onStateChange;

    const gameMode: LiveGameMode = params.gameMode || 'classic';
    const isTeamMode = !!params.isTeamMode;
    const defaultTime = GAME_MODES_CATALOG[gameMode]?.defaultTime || 15;
    const timePerQuestion = params.timePerQuestion || defaultTime;
    const questions = generateLiveQuestions(params.words, params.questionCount || 10);
    const teams = isTeamMode ? createInitialTeams() : undefined;

    this.internalRoom = {
      code: this.code,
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
          teamId: isTeamMode ? 'crimson' : undefined,
          lives: gameMode === 'survival' ? 3 : undefined,
          isEliminated: false,
          gold: gameMode === 'gold_rush' ? 0 : undefined,
          pendingChest: false,
        },
      },
      questions,
      createdAt: Date.now(),
      lastActivity: Date.now(),
    };
  }

  public async init(): Promise<void> {
    if (typeof window === 'undefined') return;
    const { default: Peer } = await import('peerjs');

    const peerId = `${PEER_PREFIX}${this.code}`;
    this.peer = new Peer(peerId, {
      debug: 0,
    });

    this.peer.on('open', () => {
      this.broadcastState();
    });

    this.peer.on('connection', (conn) => {
      conn.on('open', () => {
        conn.send({
          type: 'ROOM_STATE',
          room: computePublicRoomState(this.internalRoom),
        });
      });

      conn.on('data', (raw: unknown) => {
        const msg = raw as P2PMessage;
        this.handleMessage(msg, conn);
      });

      conn.on('close', () => {
        this.connections.forEach((c, pid) => {
          if (c === conn) {
            this.connections.delete(pid);
          }
        });
      });
    });

    this.broadcastState();
  }

  private recalculateTeamScores(): void {
    if (!this.internalRoom.teams) return;
    TEAM_IDS.forEach((id) => {
      if (this.internalRoom.teams![id]) {
        this.internalRoom.teams![id].score = Object.values(this.internalRoom.players)
          .filter((p) => p.teamId === id)
          .reduce((acc, p) => acc + p.score, 0);
      }
    });
  }

  private handleMessage(msg: P2PMessage, conn: DataConnection) {
    if (msg.type === 'JOIN') {
      const p = msg.player;
      this.connections.set(p.id, conn);
      if (!this.internalRoom.players[p.id]) {
        const assignedTeam = this.internalRoom.isTeamMode
          ? (p.teamId && TEAM_IDS.includes(p.teamId) ? p.teamId : getBalancedTeam(this.internalRoom.players))
          : undefined;

        this.internalRoom.players[p.id] = {
          id: p.id,
          name: p.name || 'Scholar',
          avatar: p.avatar || '🎓',
          score: 0,
          streak: 0,
          currentAnswer: null,
          answeredAt: null,
          isCorrect: null,
          roundScore: 0,
          isHost: false,
          teamId: assignedTeam,
          lives: this.internalRoom.gameMode === 'survival' ? 3 : undefined,
          isEliminated: false,
          gold: this.internalRoom.gameMode === 'gold_rush' ? 0 : undefined,
          pendingChest: false,
        };
      }
      this.recalculateTeamScores();
      this.broadcastState();
    } else if (msg.type === 'SUBMIT_ANSWER') {
      this.submitAnswer(msg.playerId, msg.answer);
    } else if (msg.type === 'OPEN_CHEST') {
      this.openPlayerChest(msg.playerId, msg.reward);
    } else if (msg.type === 'CLAIM_MINI_GAME') {
      this.claimMiniGameReward(msg.playerId, msg.reward);
    } else if (msg.type === 'SWITCH_TEAM') {
      this.switchTeam(msg.playerId, msg.teamId);
    } else if (msg.type === 'AUTO_BALANCE_TEAMS') {
      this.autoBalanceTeams();
    } else if (msg.type === 'UPDATE_SETTINGS') {
      this.updateSettings(msg.settings);
    } else if (msg.type === 'LEAVE') {
      delete this.internalRoom.players[msg.playerId];
      this.connections.delete(msg.playerId);
      this.recalculateTeamScores();
      this.broadcastState();
    }
  }

  public broadcastState() {
    this.internalRoom.lastActivity = Date.now();
    const publicState = computePublicRoomState(this.internalRoom);
    this.onStateChange(publicState);

    const message: P2PMessage = {
      type: 'ROOM_STATE',
      room: publicState,
    };

    this.connections.forEach((conn) => {
      if (conn.open) {
        try {
          conn.send(message);
        } catch {
          // Closed
        }
      }
    });
  }

  public switchTeam(playerId: string, teamId: LiveTeamId): void {
    if (!TEAM_IDS.includes(teamId)) return;
    const player = this.internalRoom.players[playerId];
    if (player) {
      player.teamId = teamId;
      this.recalculateTeamScores();
      this.broadcastState();
    }
  }

  public autoBalanceTeams(): void {
    const playerList = Object.values(this.internalRoom.players);
    playerList.forEach((p, idx) => {
      p.teamId = TEAM_IDS[idx % TEAM_IDS.length];
    });
    this.recalculateTeamScores();
    this.broadcastState();
  }

  public updateSettings(settings: {
    gameMode?: LiveGameMode;
    isTeamMode?: boolean;
    timePerQuestion?: number;
  }): void {
    if (this.internalRoom.status !== 'lobby') return;

    if (settings.gameMode && settings.gameMode !== this.internalRoom.gameMode) {
      this.internalRoom.gameMode = settings.gameMode;
      this.internalRoom.timePerQuestion = GAME_MODES_CATALOG[settings.gameMode]?.defaultTime || this.internalRoom.timePerQuestion;
      Object.values(this.internalRoom.players).forEach((p) => {
        p.lives = this.internalRoom.gameMode === 'survival' ? 3 : undefined;
        p.isEliminated = false;
        p.gold = this.internalRoom.gameMode === 'gold_rush' ? 0 : undefined;
        p.pendingChest = false;
        p.openedChestReward = undefined;
      });
    }

    if (settings.timePerQuestion !== undefined) {
      this.internalRoom.timePerQuestion = Math.max(5, Math.min(60, Number(settings.timePerQuestion)));
    }

    if (settings.isTeamMode !== undefined && settings.isTeamMode !== this.internalRoom.isTeamMode) {
      this.internalRoom.isTeamMode = settings.isTeamMode;
      if (this.internalRoom.isTeamMode) {
        this.internalRoom.teams = createInitialTeams();
        Object.values(this.internalRoom.players).forEach((p, idx) => {
          p.teamId = TEAM_IDS[idx % TEAM_IDS.length];
        });
        this.recalculateTeamScores();
      } else {
        this.internalRoom.teams = undefined;
        Object.values(this.internalRoom.players).forEach((p) => {
          p.teamId = undefined;
        });
      }
    }

    this.broadcastState();
  }

  public kickPlayer(targetPlayerId: string): void {
    delete this.internalRoom.players[targetPlayerId];
    const conn = this.connections.get(targetPlayerId);
    if (conn) {
      try {
        conn.send({ type: 'KICK', targetPlayerId });
        conn.close();
      } catch {
        // Ignore
      }
      this.connections.delete(targetPlayerId);
    }
    this.recalculateTeamScores();
    this.broadcastState();
  }

  public startGame(): void {
    if (this.countdownInterval) clearInterval(this.countdownInterval);
    this.internalRoom.currentQuestionIndex = 0;
    
    // Reset player scores & mode properties
    Object.values(this.internalRoom.players).forEach((p) => {
      p.score = 0;
      p.streak = 0;
      p.lives = this.internalRoom.gameMode === 'survival' ? 3 : undefined;
      p.isEliminated = false;
      p.gold = this.internalRoom.gameMode === 'gold_rush' ? 0 : undefined;
      p.roundScore = 0;
      p.currentAnswer = null;
      p.isCorrect = null;
      p.lastEffect = undefined;
      p.pendingChest = false;
      p.openedChestReward = undefined;
    });

    this.recalculateTeamScores();
    this.launchQuestion();
  }

  public launchQuestion(): void {
    if (this.countdownInterval) clearInterval(this.countdownInterval);
    this.internalRoom.status = 'question';
    this.internalRoom.countdownValue = undefined;
    this.internalRoom.countdownExpiresAt = undefined;
    this.internalRoom.questionStartedAt = Date.now();
    // 3s intro countdown + configured seconds to answer
    this.internalRoom.questionExpiresAt = Date.now() + (this.internalRoom.timePerQuestion + 3) * 1000;
    this.internalRoom.roundResults = undefined;

    Object.values(this.internalRoom.players).forEach((p) => {
      p.currentAnswer = null;
      p.answeredAt = null;
      p.isCorrect = null;
      p.roundScore = 0;
      p.pendingChest = false;
      p.openedChestReward = undefined;
      p.pendingMiniGame = false;
      p.lastMiniGameReward = undefined;
    });

    this.broadcastState();

    // Schedule automated answers for bots
    const currentQ = this.internalRoom.questions[this.internalRoom.currentQuestionIndex];
    if (currentQ) {
      Object.values(this.internalRoom.players).forEach((p) => {
        if (p.isBot) {
          const maxBotTime = Math.max(2, this.internalRoom.timePerQuestion - 2);
          const delayMs = 1200 + Math.random() * (maxBotTime * 1000);
          setTimeout(() => {
            if (this.internalRoom.status === 'question') {
              const shouldBeCorrect = Math.random() < 0.8;
              const ans = shouldBeCorrect
                ? currentQ.correctAnswer
                : currentQ.options.find((o) => o !== currentQ.correctAnswer) || currentQ.correctAnswer;
              this.submitAnswer(p.id, ans);
            }
          }, delayMs);
        }
      });
    }

    if (this.timerTimeout) clearTimeout(this.timerTimeout);
    this.timerTimeout = setTimeout(() => {
      if (this.internalRoom.status === 'question') {
        this.finalizeQuestion();
      }
    }, (this.internalRoom.timePerQuestion + 3) * 1000 + 400);
  }

  public submitAnswer(playerId: string, answer: string): void {
    if (this.internalRoom.status !== 'question') return;
    const player = this.internalRoom.players[playerId];
    if (!player || player.currentAnswer !== null) return;

    const currentQ = this.internalRoom.questions[this.internalRoom.currentQuestionIndex];
    if (!currentQ) return;

    player.currentAnswer = answer;
    const answeredAt = Date.now();
    player.answeredAt = answeredAt;
    const isCorrect = 
      answer.toLowerCase().trim() === currentQ.correctAnswer.toLowerCase().trim() ||
      Boolean(currentQ.synonyms && currentQ.synonyms.some((s) => s.toLowerCase().trim() === answer.toLowerCase().trim()));
    player.isCorrect = isCorrect;
    let effectMsg = '';

    const multiplier = player.doublePointsActive && isCorrect ? 2 : 1;
    if (player.doublePointsActive && isCorrect) {
      player.doublePointsActive = false;
    }

    if (this.internalRoom.gameMode === 'blitz') {
      if (isCorrect) {
        const elapsedMs = Math.max(0, answeredAt - this.internalRoom.questionStartedAt);
        const totalMs = this.internalRoom.timePerQuestion * 1000;
        const remainingFraction = Math.max(0, (totalMs - elapsedMs) / totalMs);
        const speedBonus = Math.round(remainingFraction * 1000);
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
            if (this.internalRoom.status === 'question' && player.pendingMiniGame === 'crystal') {
              const crystals = generateCrystalRewards();
              const chosen = crystals[Math.floor(Math.random() * crystals.length)];
              this.claimMiniGameReward(player.id, { ...chosen, type: 'crystal' });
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
    } else if (this.internalRoom.gameMode === 'survival') {
      if (isCorrect) {
        const elapsedMs = Math.max(0, player.answeredAt - this.internalRoom.questionStartedAt);
        const totalMs = this.internalRoom.timePerQuestion * 1000;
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
              if (this.internalRoom.status === 'question' && player.pendingMiniGame === 'resurrect') {
                const crypts = generateGhostResurrectRewards();
                this.claimMiniGameReward(player.id, { ...crypts[0], type: 'resurrect' });
              }
            }, 1500);
          }
        } else {
          player.pendingMiniGame = 'supply';
          effectMsg = `Survived! +${roundPoints} XP! Loot the Supply Drop! 📦`;
          if (player.isBot) {
            setTimeout(() => {
              if (this.internalRoom.status === 'question' && player.pendingMiniGame === 'supply') {
                const supplies = generateSurvivalRewards();
                const chosen = supplies[Math.floor(Math.random() * supplies.length)];
                this.claimMiniGameReward(player.id, { ...chosen, type: 'supply' });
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
    } else if (this.internalRoom.gameMode === 'gold_rush') {
      if (isCorrect) {
        const elapsedMs = Math.max(0, answeredAt - this.internalRoom.questionStartedAt);
        const totalMs = this.internalRoom.timePerQuestion * 1000;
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
            if (this.internalRoom.status === 'question' && player.pendingChest) {
              const leader = Object.values(this.internalRoom.players).find(p => p.id !== player.id && (p.gold ?? 0) > 200);
              const chests = generateChestRewards(leader?.name, leader?.id);
              const chosen = chests[Math.floor(Math.random() * chests.length)];
              this.claimMiniGameReward(player.id, {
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
      // Classic -> Lucky Prize Wheel
      if (isCorrect) {
        const elapsedMs = Math.max(0, answeredAt - this.internalRoom.questionStartedAt);
        const totalMs = this.internalRoom.timePerQuestion * 1000;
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
            if (this.internalRoom.status === 'question' && player.pendingMiniGame === 'wheel') {
              const wheels = generateWheelRewards();
              const chosen = wheels[Math.floor(Math.random() * wheels.length)];
              this.claimMiniGameReward(player.id, { ...chosen, type: 'wheel' });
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
    this.recalculateTeamScores();
    this.broadcastState();

    // Guarantee human player has ample time (at least 14s) to enjoy interactive mini-game
    if (isCorrect && !player.isBot) {
      const now = Date.now();
      const currentExpiry = this.internalRoom.questionExpiresAt ?? (now + 5000);
      const remainingMs = currentExpiry - now;
      if (remainingMs < 14000) {
        this.internalRoom.questionExpiresAt = now + 14000;
        if (this.timerTimeout) clearTimeout(this.timerTimeout);
        this.timerTimeout = setTimeout(() => {
          if (this.internalRoom.status === 'question') {
            this.finalizeQuestion();
          }
        }, 14500);
      }
    }

    // Only conclude round early if ALL players have answered AND all correct players have completed their mini-games
    const allAnswered = Object.values(this.internalRoom.players).every((p) => p.currentAnswer !== null);
    const anyPendingMiniGames = Object.values(this.internalRoom.players).some(
      (p) => p.isCorrect && (Boolean(p.pendingMiniGame) || Boolean(p.pendingChest))
    );

    if (allAnswered && !anyPendingMiniGames) {
      if (this.timerTimeout) clearTimeout(this.timerTimeout);
      this.timerTimeout = setTimeout(() => {
        if (this.internalRoom.status === 'question') {
          this.finalizeQuestion();
        }
      }, 2500);
    }
  }

  public claimMiniGameReward(playerId: string, reward: MiniGameReward): void {
    const player = this.internalRoom.players[playerId];
    if (!player) return;

    player.pendingChest = false;
    player.pendingMiniGame = false;
    player.lastMiniGameReward = reward;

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

    if (reward.victimId && this.internalRoom.players[reward.victimId]) {
      const victim = this.internalRoom.players[reward.victimId];
      const amount = reward.gold || reward.points || 0;
      if (victim.gold !== undefined) {
        const stolenGold = Math.min(amount, victim.gold);
        victim.gold = Math.max(0, victim.gold - stolenGold);
      }
      const stolenPts = Math.min(amount, victim.score);
      victim.score = Math.max(0, victim.score - stolenPts);
    }

    this.recalculateTeamScores();
    this.broadcastState();

    // Check if all players have answered AND all pending mini-games have now been claimed
    const allAnswered = Object.values(this.internalRoom.players).every((p) => p.currentAnswer !== null);
    const anyPendingMiniGames = Object.values(this.internalRoom.players).some(
      (p) => p.isCorrect && (Boolean(p.pendingMiniGame) || Boolean(p.pendingChest))
    );

    if (allAnswered && !anyPendingMiniGames) {
      if (this.timerTimeout) clearTimeout(this.timerTimeout);
      this.timerTimeout = setTimeout(() => {
        if (this.internalRoom.status === 'question') {
          this.finalizeQuestion();
        }
      }, 2500);
    }
  }

  public openPlayerChest(playerId: string, reward: ChestReward): void {
    this.claimMiniGameReward(playerId, {
      ...reward,
      type: 'chest',
      points: reward.gold,
    });
  }

  private finalizeQuestion(): void {
    this.internalRoom.status = 'round_reveal';
    const currentQ = this.internalRoom.questions[this.internalRoom.currentQuestionIndex];
    if (!currentQ) return;

    // Auto-resolve any pending mini-games for players who didn't pick in time
    Object.values(this.internalRoom.players).forEach((p) => {
      if (p.pendingChest || p.pendingMiniGame) {
        if (this.internalRoom.gameMode === 'gold_rush') {
          const chests = generateChestRewards();
          this.claimMiniGameReward(p.id, { ...chests[0], type: 'chest', points: chests[0].gold });
        } else if (this.internalRoom.gameMode === 'classic') {
          const wheels = generateWheelRewards();
          this.claimMiniGameReward(p.id, { ...wheels[0], type: 'wheel' });
        } else if (this.internalRoom.gameMode === 'blitz') {
          const crystals = generateCrystalRewards();
          this.claimMiniGameReward(p.id, { ...crystals[0], type: 'crystal' });
        } else if (this.internalRoom.gameMode === 'survival') {
          if (p.isEliminated) {
            const crypts = generateGhostResurrectRewards();
            this.claimMiniGameReward(p.id, { ...crypts[0], type: 'resurrect' });
          } else {
            const supplies = generateSurvivalRewards();
            this.claimMiniGameReward(p.id, { ...supplies[0], type: 'supply' });
          }
        }
      }
    });

    // Handle timed out players
    Object.values(this.internalRoom.players).forEach((p) => {
      if (p.currentAnswer === null) {
        p.roundScore = 0;
        p.streak = 0;
        p.isCorrect = false;
        if (this.internalRoom.gameMode === 'survival') {
          p.lives = Math.max(0, (p.lives ?? 3) - 1);
          if (p.lives === 0) p.isEliminated = true;
          p.lastEffect = p.lives === 0 ? 'Out of Hearts! Ghost Mode 👻' : `-1 Heart Time-out! (${p.lives} Left) 💔`;
        } else if (this.internalRoom.gameMode === 'blitz') {
          p.score = Math.max(0, p.score - 200);
          p.lastEffect = '-200 XP Blitz Time-out ⚡';
        } else {
          p.lastEffect = 'Time-out ⏱️';
        }
      }
    });

    this.recalculateTeamScores();

    const playerDeltas: Record<string, { deltaScore: number; isCorrect: boolean; speedBonus: number; effect?: string }> = {};
    const teamDeltas: Partial<Record<LiveTeamId, number>> = {
      crimson: 0,
      azure: 0,
      golden: 0,
      emerald: 0,
    };

    Object.values(this.internalRoom.players).forEach((p) => {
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

    this.internalRoom.roundResults = {
      correctAnswer: currentQ.correctAnswer,
      synonyms: currentQ.synonyms,
      playerDeltas,
      teamDeltas: this.internalRoom.isTeamMode ? (teamDeltas as Record<LiveTeamId, number>) : undefined,
    };

    this.broadcastState();
  }

  public advanceGame(): void {
    if (this.timerTimeout) clearTimeout(this.timerTimeout);
    if (this.countdownInterval) clearInterval(this.countdownInterval);

    if (this.internalRoom.status === 'question') {
      this.finalizeQuestion();
    } else if (this.internalRoom.status === 'round_reveal') {
      this.internalRoom.status = 'leaderboard';
      this.broadcastState();
    } else if (this.internalRoom.status === 'leaderboard') {
      if (this.internalRoom.currentQuestionIndex + 1 < this.internalRoom.totalQuestions) {
        this.internalRoom.currentQuestionIndex += 1;
        this.launchQuestion();
      } else {
        this.internalRoom.status = 'podium';
        this.broadcastState();
      }
    } else if (this.internalRoom.status === 'countdown') {
      this.launchQuestion();
    }
  }

  public destroy(): void {
    if (this.timerTimeout) clearTimeout(this.timerTimeout);
    if (this.countdownInterval) clearInterval(this.countdownInterval);
    this.connections.forEach((conn) => {
      try {
        conn.close();
      } catch {
        // Ignore
      }
    });
    this.connections.clear();
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // Ignore
      }
      this.peer = null;
    }
  }
}

export class P2PPlayerSession {
  public code: string;
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private onStateChange: (state: LiveRoomState) => void;
  private onKicked?: () => void;

  constructor(
    code: string,
    onStateChange: (state: LiveRoomState) => void,
    onKicked?: () => void
  ) {
    this.code = code.toUpperCase();
    this.onStateChange = onStateChange;
    this.onKicked = onKicked;
  }

  public async connect(playerInfo: { id: string; name: string; avatar: string; teamId?: LiveTeamId }): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    const { default: Peer } = await import('peerjs');

    return new Promise((resolve) => {
      this.peer = new Peer({ debug: 0 });

      let resolved = false;
      const timeout = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          resolve(false);
        }
      }, 5000);

      this.peer.on('open', () => {
        const hostPeerId = `${PEER_PREFIX}${this.code}`;
        this.conn = this.peer!.connect(hostPeerId, { reliable: true });

        this.conn.on('open', () => {
          if (!resolved) {
            resolved = true;
            clearTimeout(timeout);
            resolve(true);
          }
          this.conn!.send({
            type: 'JOIN',
            player: playerInfo,
          });
        });

        this.conn.on('data', (raw: unknown) => {
          const msg = raw as P2PMessage;
          if (msg.type === 'ROOM_STATE') {
            this.onStateChange(msg.room);
          } else if (msg.type === 'KICK' && msg.targetPlayerId === playerInfo.id) {
            if (this.onKicked) this.onKicked();
          }
        });

        this.conn.on('error', () => {
          if (!resolved) {
            resolved = true;
            clearTimeout(timeout);
            resolve(false);
          }
        });
      });

      this.peer.on('error', () => {
        if (!resolved) {
          resolved = true;
          clearTimeout(timeout);
          resolve(false);
        }
      });
    });
  }

  public submitAnswer(playerId: string, answer: string): void {
    if (this.conn && this.conn.open) {
      this.conn.send({
        type: 'SUBMIT_ANSWER',
        playerId,
        answer,
      });
    }
  }

  public openChest(playerId: string, reward: ChestReward): void {
    if (this.conn && this.conn.open) {
      this.conn.send({
        type: 'OPEN_CHEST',
        playerId,
        reward,
      });
    }
  }

  public claimMiniGame(playerId: string, reward: MiniGameReward): void {
    if (this.conn && this.conn.open) {
      this.conn.send({
        type: 'CLAIM_MINI_GAME',
        playerId,
        reward,
      });
    }
  }

  public switchTeam(playerId: string, teamId: LiveTeamId): void {
    if (this.conn && this.conn.open) {
      this.conn.send({
        type: 'SWITCH_TEAM',
        playerId,
        teamId,
      });
    }
  }

  public autoBalanceTeams(): void {
    if (this.conn && this.conn.open) {
      this.conn.send({
        type: 'AUTO_BALANCE_TEAMS',
      });
    }
  }

  public updateSettings(settings: { gameMode?: LiveGameMode; isTeamMode?: boolean; timePerQuestion?: number }): void {
    if (this.conn && this.conn.open) {
      this.conn.send({
        type: 'UPDATE_SETTINGS',
        settings,
      });
    }
  }

  public leave(playerId: string): void {
    if (this.conn && this.conn.open) {
      try {
        this.conn.send({
          type: 'LEAVE',
          playerId,
        });
      } catch {
        // Ignore
      }
    }
  }

  public destroy(): void {
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // Ignore
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // Ignore
      }
      this.peer = null;
    }
  }
}
