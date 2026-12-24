'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { VocabSet, UserProfile } from '@/lib/types';
import { 
  LiveRoomState, 
  LiveGameStatus,
  LiveGameMode,
  LiveTeamId,
  ChestReward,
  MiniGameReward
} from '@/lib/live-types';
import { 
  Users, 
  Play, 
  Clock, 
  Trophy, 
  Flame, 
  Copy, 
  Check, 
  Volume2, 
  LogOut, 
  Plus, 
  ShieldAlert, 
  Zap,
  Crown,
  Heart,
  Coins,
  Shield,
  Scale,
  Swords,
  Sparkles,
  RefreshCw,
  Gift,
  PackageOpen,
  Target,
  Disc,
  Crosshair,
  Award
} from 'lucide-react';
import { playSound, speakWord, triggerHaptic } from '@/lib/audio';
import confetti from 'canvas-confetti';
import { P2PHostSession, P2PPlayerSession } from '@/lib/live-p2p';
import { 
  generateRoomCode, 
  GAME_MODES_CATALOG, 
  DEFAULT_TEAMS_CONFIG, 
  TEAM_IDS,
  ChestOption,
  generateChestRewards,
  WheelOption,
  generateWheelRewards,
  CrystalOption,
  generateCrystalRewards,
  SurvivalOption,
  generateSurvivalRewards,
  generateGhostResurrectRewards
} from '@/lib/live-utils';
import { PublicProfileModal, PublicScholarUser } from '@/components/PublicProfileModal';
import MiniGameModal from '@/components/MiniGameModal';

interface MotionCountdownOverlayProps {
  questionIndex: number;
  totalQuestions: number;
  word: string;
  partOfSpeech: string;
  soundEnabled: boolean;
  onDismiss: () => void;
}

const MotionCountdownOverlay: React.FC<MotionCountdownOverlayProps> = ({
  questionIndex,
  totalQuestions,
  word,
  partOfSpeech,
  soundEnabled,
  onDismiss,
}) => {
  const [count, setCount] = useState(3);
  const dismissedRef = useRef(false);
  const onDismissRef = useRef(onDismiss);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  const safeDismiss = React.useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    onDismissRef.current();
  }, []);

  useEffect(() => {
    playSound('click', soundEnabled);
    triggerHaptic(15);

    const t1 = setTimeout(() => {
      setCount(2);
      playSound('click', soundEnabled);
      triggerHaptic(15);
    }, 750);

    const t2 = setTimeout(() => {
      setCount(1);
      playSound('click', soundEnabled);
      triggerHaptic(15);
    }, 1500);

    const t3 = setTimeout(() => {
      setCount(0); // "GO!"
      playSound('pop', soundEnabled);
      triggerHaptic(25);
    }, 2250);

    const t4 = setTimeout(() => {
      safeDismiss();
    }, 2850);

    const fallbackTimer = setTimeout(() => {
      safeDismiss();
    }, 3200);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      clearTimeout(fallbackTimer);
    };
  }, [soundEnabled, safeDismiss]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/85 backdrop-blur-md p-4 text-center select-none animate-fadeIn">
      <div className="max-w-md w-full space-y-6">
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="space-y-2"
        >
          <span className="inline-block px-3.5 py-1.5 rounded-full bg-sky-500/20 border border-sky-400/30 text-sky-300 font-extrabold text-xs uppercase tracking-widest shadow-sm">
            Question {questionIndex + 1} of {totalQuestions}
          </span>
          <h2 className="text-4xl sm:text-5xl font-black text-white tracking-tight uppercase">
            {word}
          </h2>
          <p className="text-xs font-bold text-sky-400 uppercase tracking-wider">
            Part of Speech: {partOfSpeech}
          </p>
        </motion.div>

        <div className="h-36 flex items-center justify-center overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={count}
              initial={{ scale: 0.3, opacity: 0, rotate: -15 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 1.4, opacity: 0 }}
              transition={{ type: 'spring', damping: 14, stiffness: 350 }}
              className={`font-black tracking-tight ${
                count === 0
                  ? 'text-7xl sm:text-8xl text-emerald-400 drop-shadow-[0_0_25px_rgba(52,211,153,0.6)]'
                  : 'text-8xl sm:text-9xl text-transparent bg-clip-text bg-gradient-to-tr from-sky-400 via-rose-400 to-amber-400 drop-shadow-[0_0_20px_rgba(56,189,248,0.4)]'
              }`}
            >
              {count === 0 ? 'GO!' : count}
            </motion.div>
          </AnimatePresence>
        </div>

        <p className="text-xs font-semibold text-slate-400">
          Get ready to pick the exact synonym!
        </p>

        <button
          onClick={safeDismiss}
          className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-300 hover:text-white bg-white/10 hover:bg-white/20 border border-white/15 transition-all cursor-pointer active:scale-95 shadow-sm"
        >
          Skip Intro ⚡
        </button>
      </div>
    </div>
  );
};

function getRandomWheelIndex(length: number): number {
  return Math.floor(Math.random() * length);
}

interface LiveModeViewProps {
  allSets: VocabSet[];
  profile: UserProfile;
  onUpdatePoints: (xp: number, gems?: number) => void;
  onBack: () => void;
}

export const LiveModeView: React.FC<LiveModeViewProps> = ({
  allSets,
  profile,
  onUpdatePoints,
  onBack,
}) => {
  // Tab-isolated unique player ID so multiple tabs or devices never collide
  const [localPlayerId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      let sId = sessionStorage.getItem('vocab_live_player_id');
      if (!sId) {
        sId = (profile.id && profile.id !== 'guest_user')
          ? `${profile.id}_${Math.random().toString(36).substring(2, 6)}`
          : `ply_${Math.random().toString(36).substring(2, 8)}_${Date.now().toString(36).slice(-4)}`;
        sessionStorage.setItem('vocab_live_player_id', sId);
      }
      return sId;
    }
    return profile.id || 'ply_temp';
  });

  const currentUserId = localPlayerId || profile.id;
  const hostSessionRef = useRef<P2PHostSession | null>(null);
  const playerSessionRef = useRef<P2PPlayerSession | null>(null);

  // Navigation / mode substate
  const [hubTab, setHubTab] = useState<'join' | 'host'>('join');
  
  // Join form state
  const [joinCode, setJoinCode] = useState('');
  const [joinNickname, setJoinNickname] = useState(profile.name);
  const [joinError, setJoinError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Host form state
  const [selectedSetId, setSelectedSetId] = useState<string>(allSets[0]?.id || 'all');
  const [selectedGameMode, setSelectedGameMode] = useState<LiveGameMode>('classic');
  const [isTeamModeSelected, setIsTeamModeSelected] = useState<boolean>(false);
  const [timePerQuestion, setTimePerQuestion] = useState(15);
  const [questionCount, setQuestionCount] = useState(10);

  // Active game room state
  const [room, setRoom] = useState<LiveRoomState | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [pendingAnswer, setPendingAnswer] = useState<{ qIndex: number; answer: string } | null>(null);
  const [awardClaimed, setAwardClaimed] = useState(false);
  const [viewingPlayer, setViewingPlayer] = useState<PublicScholarUser | null>(null);
  const [leaderboardTab, setLeaderboardTab] = useState<'teams' | 'scholars'>('teams');
  const awardClaimedRef = useRef(false);

  // Interactive Mini-Game state across all 4 modes (Lucky Wheel, Crystal Smash, Supply/Revive, Mystery Chest)
  const [miniGameState, setMiniGameState] = useState<{
    mode: 'wheel' | 'crystal' | 'supply' | 'resurrect' | 'chest';
    qIndex: number;
    options: any[];
    selectedIndex: number | null;
    claimedReward: MiniGameReward | null;
    leaderId?: string;
    leaderName?: string;
  } | null>(null);

  // Lucky Prize Wheel spinning animation state
  const [wheelDegree, setWheelDegree] = useState(0);
  const [isWheelSpinning, setIsWheelSpinning] = useState(false);

  // Audio & speech timer ref
  const lastStatusRef = useRef<LiveGameStatus | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  // Time remaining countdown in seconds
  const [secondsRemaining, setSecondsRemaining] = useState(0);

  // Cleanup sessions on unmount
  useEffect(() => {
    return () => {
      if (hostSessionRef.current) {
        hostSessionRef.current.destroy();
        hostSessionRef.current = null;
      }
      if (playerSessionRef.current) {
        playerSessionRef.current.destroy();
        playerSessionRef.current = null;
      }
    };
  }, []);

  // Derive active selected answer from server or local pending action
  const myPlayer = room?.players[currentUserId] || (room ? Object.values(room.players).find(p => p.id === currentUserId) : undefined);
  const selectedAnswer = (room && pendingAnswer?.qIndex === room.currentQuestionIndex)
    ? pendingAnswer.answer
    : (myPlayer?.currentAnswer || null);

  const activeRoomCode = room?.code;

  // Connect to SSE stream when in room
  useEffect(() => {
    if (!activeRoomCode) {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      return;
    }

    const sseUrl = `/api/live/stream?code=${encodeURIComponent(activeRoomCode)}&playerId=${encodeURIComponent(currentUserId)}`;
    const es = new EventSource(sseUrl);
    eventSourceRef.current = es;

    es.onmessage = (event) => {
      try {
        const updated: LiveRoomState = JSON.parse(event.data);
        if (hostSessionRef.current && (updated.status === 'countdown' || updated.currentQuestionIndex < hostSessionRef.current.internalRoom.currentQuestionIndex)) {
          return;
        }
        setRoom(updated);
      } catch {
        // Ignore parse error
      }
    };

    es.onerror = () => {
      // Browser EventSource automatically reconnects
    };

    // Fallback polling every 3 seconds to guarantee freshness
    const pollInterval = setInterval(async () => {
      if (hostSessionRef.current) return;
      try {
        const res = await fetch(`/api/live/state?code=${encodeURIComponent(activeRoomCode)}&playerId=${encodeURIComponent(currentUserId)}`);
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.room) {
            setRoom(data.room);
          }
        }
      } catch {
        // Ignore fallback poll errors
      }
    }, 3000);

    return () => {
      es.close();
      eventSourceRef.current = null;
      clearInterval(pollInterval);
    };
  }, [activeRoomCode, currentUserId]);

  // Audio cues and timers on status transition
  useEffect(() => {
    if (!room) return;

    if (lastStatusRef.current !== room.status) {
      lastStatusRef.current = room.status;

      if (room.status === 'countdown') {
        playSound('click', profile.soundEnabled);
      } else if (room.status === 'question') {
        playSound('click', profile.soundEnabled);
      } else if (room.status === 'round_reveal') {
        const me = room.players[currentUserId];
        if (me && me.isCorrect) {
          playSound('correct', profile.soundEnabled);
          confetti({ particleCount: 40, spread: 60, origin: { y: 0.6 } });
        } else {
          playSound('wrong', profile.soundEnabled);
        }
      } else if (room.status === 'podium' && !awardClaimedRef.current) {
        awardClaimedRef.current = true;
        playSound('win', profile.soundEnabled);
        confetti({ particleCount: 140, spread: 100, origin: { y: 0.5 } });
        
        // Award XP & Gems based on final rank
        const myRank = room.leaderboard.findIndex((e) => e.id === currentUserId) + 1;
        let xpBonus = 120;
        let gemBonus = 25;

        if (myRank === 1) {
          xpBonus = 600;
          gemBonus = 120;
        } else if (myRank === 2) {
          xpBonus = 400;
          gemBonus = 80;
        } else if (myRank === 3) {
          xpBonus = 300;
          gemBonus = 60;
        }

        requestAnimationFrame(() => {
          onUpdatePoints(xpBonus, gemBonus);
          setAwardClaimed(true);
        });
      }
    }
  }, [room, currentUserId, profile.soundEnabled, onUpdatePoints]);

  const questionExpiresAt = room?.questionExpiresAt;
  const isQuestionStatus = room?.status === 'question';

  // Local timer countdown for question phase
  useEffect(() => {
    if (!isQuestionStatus || !questionExpiresAt) return;

    const updateTimer = () => {
      const now = Date.now();
      const diffMs = questionExpiresAt - now;
      const secs = Math.max(0, Math.ceil(diffMs / 1000));
      setSecondsRemaining(secs);
    };

    const initialTimer = setTimeout(updateTimer, 0);
    const interval = setInterval(updateTimer, 500);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [isQuestionStatus, questionExpiresAt]);

  const secondsRemainingDisplay = isQuestionStatus ? secondsRemaining : 0;

  // Track dismissed intro countdown per question
  const [dismissedCountdownQ, setDismissedCountdownQ] = useState<number>(-1);

  // Auto-synchronize interactive mini-games across all modes
  useEffect(() => {
    if (!room) return;

    if (room.status !== 'question' && room.status !== 'round_reveal') return;

    const me = room.players[currentUserId];

    // If player is confirmed incorrect, immediately dismiss any mini-game modal
    if (me && me.isCorrect === false && miniGameState) {
      const timer = setTimeout(() => setMiniGameState(null), 0);
      return () => clearTimeout(timer);
    }

    const hasPending = me?.pendingMiniGame || (room.gameMode === 'gold_rush' && me?.pendingChest);
    const alreadyClaimed = me?.lastMiniGameReward || me?.openedChestReward;

    if (hasPending && !alreadyClaimed) {
      if (!miniGameState || miniGameState.qIndex !== room.currentQuestionIndex) {
        let mode: 'wheel' | 'crystal' | 'supply' | 'resurrect' | 'chest' = 'wheel';
        let options: any[] = [];
        let leaderId: string | undefined;
        let leaderName: string | undefined;

        if (room.gameMode === 'classic') {
          mode = 'wheel';
          options = generateWheelRewards();
        } else if (room.gameMode === 'blitz') {
          mode = 'crystal';
          options = generateCrystalRewards();
        } else if (room.gameMode === 'survival') {
          mode = me?.isEliminated ? 'resurrect' : 'supply';
          options = me?.isEliminated ? generateGhostResurrectRewards() : generateSurvivalRewards();
        } else if (room.gameMode === 'gold_rush') {
          mode = 'chest';
          const leader = room.leaderboard.find((p) => p.id !== currentUserId && (p.gold || 0) > 0);
          leaderId = leader?.id;
          leaderName = leader?.name;
          options = generateChestRewards(leaderName, leaderId);
        }

        const timer = setTimeout(() => {
          setMiniGameState({
            mode,
            qIndex: room.currentQuestionIndex,
            options,
            selectedIndex: null,
            claimedReward: null,
            leaderId,
            leaderName,
          });
        }, 0);
        return () => clearTimeout(timer);
      }
    }
  }, [room, currentUserId, miniGameState]);

  // Auto-launch safety for legacy 'countdown' status
  useEffect(() => {
    if (room?.status !== 'countdown') return;
    const timeout = setTimeout(() => {
      if (hostSessionRef.current) {
        hostSessionRef.current.launchQuestion();
      }
      if (room?.code) {
        fetch('/api/live/action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'launch_question',
            code: room.code,
            hostId: currentUserId,
          }),
        }).catch(() => {});
      }
    }, 1000);
    return () => clearTimeout(timeout);
  }, [room?.status, room?.code, currentUserId]);

  // Clean join code input (remove spaces, uppercase)
  const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6);
    setJoinCode(val);
    setJoinError('');
  };

  // Action: Create Room (Host)
  const handleCreateRoom = async () => {
    setIsSubmitting(true);
    setJoinError('');
    try {
      let wordsToUse = allSets[0]?.words || [];
      let setName = allSets[0]?.title || 'Vocabulary Battle';

      if (selectedSetId === 'all') {
        const pool: typeof wordsToUse = [];
        allSets.forEach((s) => pool.push(...s.words));
        wordsToUse = pool;
        setName = 'All Sets Combined';
      } else {
        const found = allSets.find((s) => s.id === selectedSetId);
        if (found) {
          wordsToUse = found.words;
          setName = found.title;
        }
      }

      const generatedCode = generateRoomCode();
      const hostAvatar = profile.avatarId === 'default-student' ? '🎓' : '🦁';
      const defaultTime = GAME_MODES_CATALOG[selectedGameMode]?.defaultTime || timePerQuestion;

      // 1. Initialize P2P Host Session
      const hostSession = new P2PHostSession(
        generatedCode,
        {
          hostId: currentUserId,
          hostName: profile.name,
          hostAvatar,
          setName,
          words: wordsToUse,
          gameMode: selectedGameMode,
          isTeamMode: isTeamModeSelected,
          timePerQuestion: defaultTime,
          questionCount,
        },
        (updated) => {
          setRoom(updated);
        }
      );

      await hostSession.init();
      hostSessionRef.current = hostSession;

      // 2. Also register room with server as fallback
      try {
        await fetch('/api/live/action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'create_room',
            code: generatedCode,
            hostId: currentUserId,
            hostName: profile.name,
            hostAvatar,
            words: wordsToUse,
            setName,
            gameMode: selectedGameMode,
            isTeamMode: isTeamModeSelected,
            timePerQuestion: defaultTime,
            questionCount,
          }),
        });
      } catch {
        // P2P session coordinates live match
      }

      setRoom(hostSession.internalRoom as unknown as LiveRoomState);
      setIsHost(true);
      playSound('click', profile.soundEnabled);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create room';
      setJoinError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Action: Join Room (Participant)
  const handleJoinRoom = async () => {
    const cleanCode = (joinCode || '').trim().toUpperCase();
    if (!cleanCode || cleanCode.length < 4) {
      setJoinError('Please enter a valid 6-character room code.');
      return;
    }

    setIsSubmitting(true);
    setJoinError('');

    const playerAvatar = profile.avatarId === 'default-student' ? '🎓' : '🦁';
    const playerName = joinNickname.trim() || profile.name;

    try {
      // 1. Attempt direct P2P connection to Host
      const playerSession = new P2PPlayerSession(
        cleanCode,
        (updated) => {
          setRoom(updated);
          setIsHost(updated.hostId === currentUserId);
        },
        () => {
          handleLeaveRoom();
        }
      );

      const p2pConnected = await playerSession.connect({
        id: currentUserId,
        name: playerName,
        avatar: playerAvatar,
      });

      if (p2pConnected) {
        playerSessionRef.current = playerSession;
        setIsHost(false);
        playSound('click', profile.soundEnabled);
        setIsSubmitting(false);
        return;
      }

      // 2. Fallback to HTTP API route
      const res = await fetch('/api/live/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'join_room',
          code: cleanCode,
          playerId: currentUserId,
          playerName,
          playerAvatar,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Room not found. Please verify your 6-digit code and ensure the host is in the lobby.');
      }

      setRoom(data.room);
      setIsHost(data.room.hostId === currentUserId);
      playSound('click', profile.soundEnabled);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Room not found. Please verify your 6-digit code or ensure the host is online.';
      setJoinError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Action: Switch Team
  const handleSwitchTeam = async (teamId: LiveTeamId) => {
    if (!room) return;
    playSound('click', profile.soundEnabled);
    triggerHaptic(15);

    if (hostSessionRef.current) {
      hostSessionRef.current.switchTeam(currentUserId, teamId);
    } else if (playerSessionRef.current) {
      playerSessionRef.current.switchTeam(currentUserId, teamId);
    }

    fetch('/api/live/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'switch_team',
        code: room.code,
        playerId: currentUserId,
        teamId,
      }),
    }).catch(() => {});
  };

  // Action: Auto Balance Teams
  const handleAutoBalanceTeams = async () => {
    if (!room || !isHost) return;
    playSound('pop', profile.soundEnabled);
    triggerHaptic(20);

    if (hostSessionRef.current) {
      hostSessionRef.current.autoBalanceTeams();
    }
    fetch('/api/live/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'auto_balance_teams',
        code: room.code,
        hostId: currentUserId,
      }),
    }).catch(() => {});
  };

  // Action: Update Lobby Settings
  const handleUpdateLobbySettings = async (settings: { gameMode?: LiveGameMode; isTeamMode?: boolean }) => {
    if (!room || !isHost) return;
    playSound('click', profile.soundEnabled);

    if (hostSessionRef.current) {
      hostSessionRef.current.updateSettings(settings);
    }
    fetch('/api/live/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_settings',
        code: room.code,
        hostId: currentUserId,
        settings,
      }),
    }).catch(() => {});
  };

  // Action: Kick Player
  const handleKickPlayer = async (targetId: string) => {
    if (!room || !isHost) return;
    if (hostSessionRef.current) {
      hostSessionRef.current.kickPlayer(targetId);
    }
    fetch('/api/live/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'kick_player',
        code: room.code,
        hostId: currentUserId,
        targetPlayerId: targetId,
      }),
    }).catch(() => {});
  };

  // Action: Start Game
  const handleStartGame = async () => {
    if (!room || !isHost) return;
    if (hostSessionRef.current) {
      hostSessionRef.current.startGame();
      playSound('win', profile.soundEnabled);
    }
    fetch('/api/live/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'start_game',
        code: room.code,
        hostId: currentUserId,
      }),
    }).catch(() => {});
  };

  // Helper: Find correct synonym for local pre-detection
  const findCorrectSynonym = (wordText: string): string | null => {
    for (const s of allSets) {
      const w = s.words.find((item) => item.word.toLowerCase() === wordText.toLowerCase());
      if (w && w.synonyms && w.synonyms[0]) return w.synonyms[0];
    }
    return null;
  };

  // Action: Submit Answer
  const handleSubmitAnswer = async (answer: string) => {
    if (!room || room.status !== 'question' || selectedAnswer) return;

    setPendingAnswer({ qIndex: room.currentQuestionIndex, answer });
    playSound('click', profile.soundEnabled);
    triggerHaptic(20);

    // Determine whether the chosen answer is strictly correct (never allow host or players to spin on incorrect answers)
    const checkIsAnswerCorrect = (): boolean | null => {
      // 1. Authoritative check if correctAnswer is available on currentQuestion (e.g. host)
      if (room.currentQuestion?.correctAnswer) {
        const correct = room.currentQuestion.correctAnswer.toLowerCase().trim();
        const chosen = answer.toLowerCase().trim();
        if (chosen === correct) return true;
        if (room.currentQuestion.synonyms && room.currentQuestion.synonyms.some((s) => s.toLowerCase().trim() === chosen)) {
          return true;
        }
        return false; // Authoritatively incorrect!
      }

      // 2. Local vocabulary check for known synonyms
      if (room.currentQuestion?.word) {
        for (const s of allSets) {
          const w = s.words.find((item) => item.word.toLowerCase() === room.currentQuestion?.word.toLowerCase());
          if (w && w.synonyms) {
            if (w.synonyms.some((syn) => syn.toLowerCase().trim() === answer.toLowerCase().trim())) {
              return true;
            }
          }
        }
      }

      // 3. Unknown locally, defer to authoritative server confirmation
      return null;
    };

    const isAnswerCorrect = checkIsAnswerCorrect();

    // Trigger mini-game ONLY if the player's answer is strictly correct (never for incorrect answers!)
    if (isAnswerCorrect === true) {
      if (room.gameMode === 'classic') {
        setWheelDegree(0);
        setIsWheelSpinning(false);
        setMiniGameState({
          mode: 'wheel',
          qIndex: room.currentQuestionIndex,
          options: generateWheelRewards(),
          selectedIndex: null,
          claimedReward: null,
        });
      } else if (room.gameMode === 'blitz') {
        setMiniGameState({
          mode: 'crystal',
          qIndex: room.currentQuestionIndex,
          options: generateCrystalRewards(),
          selectedIndex: null,
          claimedReward: null,
        });
      } else if (room.gameMode === 'survival') {
        const isGhost = Boolean(myPlayer?.isEliminated);
        setMiniGameState({
          mode: isGhost ? 'resurrect' : 'supply',
          qIndex: room.currentQuestionIndex,
          options: isGhost ? generateGhostResurrectRewards() : generateSurvivalRewards(),
          selectedIndex: null,
          claimedReward: null,
        });
      } else if (room.gameMode === 'gold_rush') {
        const leader = room.leaderboard.find((p) => p.id !== currentUserId && (p.gold || 0) > 0);
        const trio = generateChestRewards(leader?.name, leader?.id);
        setMiniGameState({
          mode: 'chest',
          qIndex: room.currentQuestionIndex,
          options: trio,
          selectedIndex: null,
          claimedReward: null,
          leaderId: leader?.id,
          leaderName: leader?.name,
        });
      }
    } else if (isAnswerCorrect === false) {
      // Explicitly ensure mini-game modal is closed on incorrect answers
      setMiniGameState(null);
    }

    if (isHost && hostSessionRef.current) {
      hostSessionRef.current.submitAnswer(currentUserId, answer);
    } else if (playerSessionRef.current) {
      playerSessionRef.current.submitAnswer(currentUserId, answer);
    }

    fetch('/api/live/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'submit_answer',
        code: room.code,
        playerId: currentUserId,
        answer,
      }),
    })
      .then(async (res) => {
        if (res.ok && !hostSessionRef.current) {
          const data = await res.json();
          if (data.success && data.room) {
            setRoom(data.room);
          }
        }
      })
      .catch(() => {});
  };

  // Action: Spin Lucky Prize Wheel (Classic Arena mode)
  const handleSpinWheel = () => {
    if (!miniGameState || miniGameState.mode !== 'wheel' || isWheelSpinning || miniGameState.claimedReward) return;

    setIsWheelSpinning(true);
    const winIdx = getRandomWheelIndex(miniGameState.options.length);
    const degreesPerSector = 360 / miniGameState.options.length; // 60 deg
    // Rotate 5 full revolutions + align sector center to 12 o'clock pointer
    const spins = 5;
    const targetRotation = spins * 360 + (360 - (winIdx * degreesPerSector + degreesPerSector / 2));
    setWheelDegree(targetRotation);

    let tickCount = 0;
    const tickInterval = setInterval(() => {
      playSound('click', profile.soundEnabled);
      triggerHaptic(10);
      tickCount++;
      if (tickCount > 20) clearInterval(tickInterval);
    }, 150);

    setTimeout(() => {
      clearInterval(tickInterval);
      setIsWheelSpinning(false);
      handleClaimReward(miniGameState.options[winIdx], winIdx);
    }, 3200);
  };

  // Action: Universal Mini-Game Reward Claim (Wheel, Crystal, Supply, Resurrect, Chest)
  const handleClaimReward = (reward: MiniGameReward, selectedIdx: number) => {
    if (!miniGameState || miniGameState.selectedIndex !== null || !room) return;

    playSound('win', profile.soundEnabled);
    triggerHaptic(30);
    confetti({ particleCount: 60, spread: 85, origin: { y: 0.5 } });

    const finalReward: MiniGameReward = {
      ...reward,
      victimId: reward.victimId || (reward.title.includes('Heist') ? miniGameState.leaderId : undefined),
      stolenFrom: reward.stolenFrom || (reward.title.includes('Heist') ? miniGameState.leaderName : undefined),
    };

    setMiniGameState((prev) =>
      prev
        ? {
            ...prev,
            selectedIndex: selectedIdx,
            claimedReward: finalReward,
          }
        : null
    );

    // Optimistically update room player
    setRoom((prevRoom) => {
      if (!prevRoom) return null;
      const me = prevRoom.players[currentUserId];
      if (!me) return prevRoom;

      const pts = finalReward.points || finalReward.gold || 0;
      let newLives = me.lives;
      let newIsEliminated = me.isEliminated;
      let newHasShield = me.hasShield;
      let newDoublePoints = me.doublePointsActive;
      let newFiftyFifty = me.fiftyFiftyActive;

      if (finalReward.powerUp === 'shield') newHasShield = true;
      if (finalReward.powerUp === 'double_points') newDoublePoints = true;
      if (finalReward.powerUp === 'fifty_fifty') newFiftyFifty = true;
      if (finalReward.powerUp === 'extra_life') {
        newLives = Math.min(4, (me.lives ?? 3) + 1);
        newIsEliminated = false;
      }
      if (finalReward.powerUp === 'resurrect') {
        newLives = 1;
        newIsEliminated = false;
      }

      const updatedGold = (me.gold || 0) + (finalReward.gold || 0);
      const updatedScore = me.score + pts;
      const updatedPlayers = {
        ...prevRoom.players,
        [currentUserId]: {
          ...me,
          pendingChest: false,
          pendingMiniGame: false as const,
          lastMiniGameReward: finalReward,
          openedChestReward: finalReward.gold ? {
            title: finalReward.title,
            emoji: finalReward.emoji,
            gold: finalReward.gold,
            effect: finalReward.effect,
            badge: finalReward.badge,
            color: finalReward.color,
            victimId: finalReward.victimId,
            stolenFrom: finalReward.stolenFrom,
          } : me.openedChestReward,
          gold: updatedGold,
          score: updatedScore,
          roundScore: me.roundScore + pts,
          lives: newLives,
          isEliminated: newIsEliminated,
          hasShield: newHasShield,
          doublePointsActive: newDoublePoints,
          fiftyFiftyActive: newFiftyFifty,
          lastEffect: finalReward.effect,
        },
      };

      if (finalReward.victimId && updatedPlayers[finalReward.victimId]) {
        const victim = updatedPlayers[finalReward.victimId];
        const stolen = Math.min(pts, victim.gold || victim.score || 0);
        if (victim.gold !== undefined) {
          updatedPlayers[finalReward.victimId] = {
            ...victim,
            gold: Math.max(0, (victim.gold || 0) - stolen),
            score: Math.max(0, victim.score - stolen),
          };
        } else {
          updatedPlayers[finalReward.victimId] = {
            ...victim,
            score: Math.max(0, victim.score - stolen),
          };
        }
      }

      return {
        ...prevRoom,
        players: updatedPlayers,
      };
    });

    if (isHost && hostSessionRef.current) {
      hostSessionRef.current.claimMiniGameReward(currentUserId, finalReward);
    } else if (playerSessionRef.current) {
      playerSessionRef.current.claimMiniGame(currentUserId, finalReward);
    }

    fetch('/api/live/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'claim_mini_game',
        code: room.code,
        playerId: currentUserId,
        reward: finalReward,
      }),
    }).catch(() => {});
  };

  // Action: Advance Game
  const handleAdvanceGame = async () => {
    if (!room || !isHost) return;
    if (hostSessionRef.current) {
      hostSessionRef.current.advanceGame();
      playSound('click', profile.soundEnabled);
    }
    fetch('/api/live/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'advance_game',
        code: room.code,
        hostId: currentUserId,
      }),
    })
      .then(async (res) => {
        if (res.ok && !hostSessionRef.current) {
          const data = await res.json();
          if (data.success && data.room) {
            setRoom(data.room);
          }
        }
      })
      .catch(() => {});
  };

  // Action: Leave Room
  const handleLeaveRoom = async () => {
    if (hostSessionRef.current) {
      hostSessionRef.current.destroy();
      hostSessionRef.current = null;
    }
    if (playerSessionRef.current) {
      playerSessionRef.current.leave(currentUserId);
      playerSessionRef.current.destroy();
      playerSessionRef.current = null;
    }
    if (room) {
      fetch('/api/live/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'leave_room',
          code: room.code,
          playerId: currentUserId,
        }),
      }).catch(() => {});
    }
    setRoom(null);
    setIsHost(false);
    setPendingAnswer(null);
    awardClaimedRef.current = false;
    setAwardClaimed(false);
  };

  const copyRoomCode = () => {
    if (!room) return;
    navigator.clipboard.writeText(room.code);
    setCopiedCode(true);
    playSound('click', profile.soundEnabled);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  // Current Game Mode metadata helper
  const activeModeMeta = GAME_MODES_CATALOG[room?.gameMode || selectedGameMode] || GAME_MODES_CATALOG.classic;

  // -------------------------------------------------------------
  // VIEW: LOBBY / HUB SELECTOR (Join vs Host)
  // -------------------------------------------------------------
  if (!room) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6 sm:py-10 space-y-8">
        
        {/* Header Breadcrumb */}
        <div className="flex items-center justify-between">
          <button
            onClick={onBack}
            className="text-xs font-medium text-stone-500 hover:text-zinc-900 cursor-pointer"
          >
            ← Back to Study
          </button>
          <span className="font-mono text-[11px] uppercase tracking-wider text-stone-500">
            Live Multiplayer
          </span>
        </div>

        {/* Clean Live Header (no indigo neon hero) */}
        <div className="border-b border-[#e6e3dc] pb-6 space-y-2">
          <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-zinc-950">
            Live Rooms
          </h1>
          <p className="text-sm text-stone-600 max-w-xl leading-relaxed">
            Join an active match with a 6-character code, or host a solo or team game for your class or friends.
          </p>
        </div>

        {/* Tab Toggle: Join with Code vs Host a Game */}
        <div className="flex items-center justify-center p-1 rounded-lg bg-[#f0ede6] max-w-sm mx-auto">
          <button
            onClick={() => {
              setHubTab('join');
              setJoinError('');
              playSound('click', profile.soundEnabled);
            }}
            className={`flex-1 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              hubTab === 'join'
                ? 'bg-white text-zinc-900 shadow-xs'
                : 'text-stone-600 hover:text-zinc-900'
            }`}
          >
            Join with code
          </button>
          <button
            onClick={() => {
              setHubTab('host');
              setJoinError('');
              playSound('click', profile.soundEnabled);
            }}
            className={`flex-1 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              hubTab === 'host'
                ? 'bg-white text-zinc-900 shadow-xs'
                : 'text-stone-600 hover:text-zinc-900'
            }`}
          >
            Host a game
          </button>
        </div>

        {/* Error message banner */}
        {joinError && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2 max-w-md mx-auto">
            <ShieldAlert className="w-4 h-4 shrink-0 text-[#dc352c]" />
            <span>{joinError}</span>
          </div>
        )}

        {/* TAB 1: JOIN WITH CODE */}
        {hubTab === 'join' && (
          <div className="max-w-md mx-auto p-6 sm:p-8 rounded-2xl vm-card space-y-6">
            <div className="text-center space-y-1">
              <h3 className="font-serif text-xl font-medium text-zinc-950">
                Enter room code
              </h3>
              <p className="text-xs text-stone-500">
                Ask the host for the 6-character code.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500 mb-1.5">
                  Room code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={handleCodeChange}
                  placeholder="7X9K2P"
                  className="w-full text-center text-3xl font-mono font-bold tracking-[0.25em] uppercase py-3 rounded-xl bg-[#faf9f6] border border-[#dedad0] focus:border-zinc-900 focus:outline-none transition-colors placeholder:text-stone-300"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500 mb-1.5">
                  Display name
                </label>
                <input
                  type="text"
                  maxLength={24}
                  value={joinNickname}
                  onChange={(e) => setJoinNickname(e.target.value)}
                  placeholder="Your name"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#dedad0] text-sm font-medium text-zinc-900 focus:border-zinc-900 focus:outline-none"
                />
              </div>

              <button
                onClick={handleJoinRoom}
                disabled={isSubmitting || joinCode.length < 4}
                className={`w-full py-3 rounded-lg font-semibold text-sm text-white transition-colors flex items-center justify-center gap-2 ${
                  joinCode.length >= 4 && !isSubmitting
                    ? 'bg-zinc-900 hover:bg-zinc-800 cursor-pointer'
                    : 'bg-stone-300 cursor-not-allowed'
                }`}
              >
                <span>{isSubmitting ? 'Joining room...' : 'Join room'}</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: HOST A GAME */}
        {hubTab === 'host' && (
          <div className="max-w-3xl mx-auto p-6 sm:p-8 rounded-2xl vm-card space-y-6">
            <div className="pb-4 border-b border-[#eceae3]">
              <h3 className="font-serif text-xl font-medium text-zinc-950">
                Host a live room
              </h3>
              <p className="text-xs text-stone-500 mt-0.5">
                Choose a game mode, format, and vocabulary deck to generate a room code.
              </p>
            </div>

            <div className="space-y-6">
              
              {/* STEP 1: FUN GAME MODES */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                    1. Choose Live Game Mode
                  </label>
                  <span className="text-[11px] font-bold text-sky-500">
                    4 Unique Fun Game Styles
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(Object.keys(GAME_MODES_CATALOG) as LiveGameMode[]).map((modeKey) => {
                    const mode = GAME_MODES_CATALOG[modeKey];
                    const isSelected = selectedGameMode === modeKey;

                    return (
                      <button
                        key={modeKey}
                        type="button"
                        onClick={() => {
                          setSelectedGameMode(modeKey);
                          setTimePerQuestion(mode.defaultTime);
                          playSound('click', profile.soundEnabled);
                        }}
                        className={`p-4 rounded-2xl border-2 text-left transition-all relative overflow-hidden group/mode cursor-pointer ${
                          isSelected
                            ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/50 shadow-md ring-2 ring-sky-400/20'
                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 bg-slate-50/50 dark:bg-slate-900/40'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2">
                            <span className="text-2xl">{mode.icon}</span>
                            <div>
                              <div className="font-black text-sm text-slate-900 dark:text-white">
                                {mode.name}
                              </div>
                              <div className="text-[10px] font-bold text-slate-400">
                                {mode.tagline}
                              </div>
                            </div>
                          </div>

                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${mode.badgeBg} ${mode.badgeBorder} ${mode.badgeText}`}>
                            {mode.badge}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                          {mode.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* STEP 2: PLAY FORMAT (SOLO VS TEAMS) */}
              <div className="space-y-2.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  2. Play Format (Solo or Teams)
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setIsTeamModeSelected(false);
                      playSound('click', profile.soundEnabled);
                    }}
                    className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                      !isTeamModeSelected
                        ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/50 shadow-sm ring-2 ring-sky-400/20'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Swords className="w-5 h-5 text-sky-500" />
                      <div className="font-black text-sm text-slate-900 dark:text-white">
                        Solo Free-For-All
                      </div>
                    </div>
                    <p className="text-xs text-slate-500">
                      Every scholar battles individually for the top podium crown and XP rewards.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsTeamModeSelected(true);
                      playSound('click', profile.soundEnabled);
                    }}
                    className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                      isTeamModeSelected
                        ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/50 shadow-sm ring-2 ring-amber-400/20'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Shield className="w-5 h-5 text-amber-500" />
                      <div className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span>Team Clash</span>
                        <span className="px-1.5 py-0.2 rounded-md bg-amber-500 text-white text-[9px] font-black uppercase">New!</span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-500">
                      Players compete together in 4 legendary teams! Team scores aggregate member points.
                    </p>
                  </button>
                </div>

                {isTeamModeSelected && (
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      The 4 Competing Teams in this Match:
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {TEAM_IDS.map((tid) => {
                        const tc = DEFAULT_TEAMS_CONFIG[tid];
                        return (
                          <div key={tid} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center gap-2">
                            <span className="text-xl">{tc.emoji}</span>
                            <div className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                              {tc.name}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* STEP 3: CHOOSE DECK */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  3. Select Vocabulary Set
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-48 overflow-y-auto p-1">
                  <button
                    type="button"
                    onClick={() => setSelectedSetId('all')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      selectedSetId === 'all'
                        ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 font-bold'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-xs font-bold">✨ Master Pool (All Sets)</div>
                    <div className="text-[10px] text-slate-400">All available test words &amp; synonyms</div>
                  </button>

                  {allSets.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedSetId(s.id)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        selectedSetId === s.id
                          ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 font-bold'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-xs font-bold truncate">{s.title}</div>
                      <div className="text-[10px] text-slate-400">{s.words.length} terms · {s.category}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* STEP 4: QUESTION COUNT & TIME */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    4. Question Count
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[5, 10, 15, 20].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setQuestionCount(num)}
                        className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                          questionCount === num
                            ? 'bg-sky-500 text-white border-sky-500 shadow-sm'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {num} Qs
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    5. Time Per Question
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[7, 10, 15, 20].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setTimePerQuestion(sec)}
                        className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                          timePerQuestion === sec
                            ? 'bg-sky-500 text-white border-sky-500 shadow-sm'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  onClick={handleCreateRoom}
                  disabled={isSubmitting}
                  className="w-full py-4 rounded-2xl font-black text-sm text-white bg-gradient-to-r from-amber-500 via-rose-500 to-amber-500 hover:from-amber-600 hover:to-rose-600 shadow-lg shadow-amber-500/25 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Crown className="w-5 h-5 fill-white" />
                  <span>{isSubmitting ? 'Creating Arena...' : `Create ${activeModeMeta.name} Arena & Get Code`}</span>
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    );
  }

  // -------------------------------------------------------------
  // VIEW: ACTIVE ROOM - LOBBY (WAITING FOR PLAYERS)
  // -------------------------------------------------------------
  if (room.status === 'lobby') {
    const playersList = Object.values(room.players);
    const isTeam = !!room.isTeamMode;

    return (
      <div className="max-w-4xl mx-auto px-4 py-6 sm:py-10 space-y-6">
        
        {/* Top Leave / Code Bar */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
          <button
            onClick={handleLeaveRoom}
            className="flex items-center gap-1.5 text-xs font-semibold text-rose-500 hover:text-rose-600 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Leave Lobby</span>
          </button>

          <div className="text-xs text-slate-500 flex items-center gap-2">
            <span>Set: <strong className="text-slate-800 dark:text-slate-200">{room.setName}</strong></span>
            <span>·</span>
            <span className="font-bold text-sky-600 dark:text-sky-400">{room.totalQuestions} Questions</span>
          </div>
        </div>

        {/* Huge Room Code Banner */}
        <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-indigo-900 via-slate-900 to-indigo-950 text-white shadow-2xl text-center space-y-3 border border-indigo-800/60 relative overflow-hidden">
          
          {/* Active Mode & Format Pill */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase border ${activeModeMeta.badgeBg} ${activeModeMeta.badgeBorder} ${activeModeMeta.badgeText} flex items-center gap-1.5`}>
              <span>{activeModeMeta.icon}</span>
              <span>{activeModeMeta.name}</span>
            </span>

            <span className="px-3 py-1 rounded-full bg-white/10 text-slate-200 text-xs font-extrabold uppercase border border-white/15 flex items-center gap-1.5">
              {isTeam ? <Shield className="w-3.5 h-3.5 text-amber-400" /> : <Swords className="w-3.5 h-3.5 text-sky-400" />}
              <span>{isTeam ? 'Team Clash Mode' : 'Solo Battle Mode'}</span>
            </span>
          </div>

          <div className="space-y-1">
            <span className="text-xs uppercase font-extrabold tracking-widest text-indigo-300">
              Join with Code at Study Master
            </span>
            <div className="flex items-center justify-center gap-3">
              <span className="text-5xl sm:text-7xl font-black tracking-widest font-mono text-transparent bg-clip-text bg-gradient-to-r from-sky-400 via-white to-rose-400 select-all">
                {room.code}
              </span>
              <button
                onClick={copyRoomCode}
                className="p-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white transition-all active:scale-95 cursor-pointer"
                title="Copy Code"
              >
                {copiedCode ? <Check className="w-6 h-6 text-emerald-400" /> : <Copy className="w-6 h-6" />}
              </button>
            </div>
            {copiedCode && (
              <span className="text-xs font-bold text-emerald-400 animate-pulse">
                Code copied to clipboard!
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-xs text-indigo-200">
            <span className="px-3 py-1 rounded-full bg-white/10">
              ⏱️ {room.timePerQuestion}s per question
            </span>
            <span className="px-3 py-1 rounded-full bg-white/10">
              📝 {room.totalQuestions} questions
            </span>
            <span className="px-3 py-1 rounded-full bg-white/10">
              👥 {playersList.length} scholar{playersList.length === 1 ? '' : 's'} connected
            </span>
          </div>
        </div>

        {/* TEAM CLASH LOBBY ARENA */}
        {isTeam ? (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-amber-500" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Team Rosters ({playersList.length} Players)
                </h3>
              </div>

              <div className="flex items-center gap-2">
                {isHost && (
                  <button
                    onClick={handleAutoBalanceTeams}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                    title="Automatically balance players evenly across all 4 teams"
                  >
                    <Scale className="w-3.5 h-3.5" />
                    <span>Auto-Balance Teams</span>
                  </button>
                )}
              </div>
            </div>

            {/* 4 Team Bins Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {TEAM_IDS.map((tid) => {
                const tc = DEFAULT_TEAMS_CONFIG[tid];
                const teamMembers = playersList.filter((p) => p.teamId === tid);
                const isMyTeam = myPlayer?.teamId === tid;

                return (
                  <div
                    key={tid}
                    className={`p-4 rounded-3xl border-2 transition-all space-y-3 bg-white dark:bg-slate-800 ${
                      isMyTeam
                        ? `${tc.borderClass} shadow-lg ring-2 ring-sky-400/20`
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {/* Team Header */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">{tc.emoji}</span>
                        <div>
                          <div className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                            <span>{tc.name}</span>
                            {isMyTeam && (
                              <span className="px-1.5 py-0.2 rounded-md bg-emerald-500 text-white text-[9px] font-black uppercase">Your Team</span>
                            )}
                          </div>
                          <div className="text-[10px] font-semibold text-slate-400">
                            {teamMembers.length} member{teamMembers.length === 1 ? '' : 's'}
                          </div>
                        </div>
                      </div>

                      {!isMyTeam && (
                        <button
                          onClick={() => handleSwitchTeam(tid)}
                          className="px-3 py-1 rounded-xl text-xs font-bold text-white bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 transition-all cursor-pointer active:scale-95"
                        >
                          Join Team
                        </button>
                      )}
                    </div>

                    {/* Member Avatars */}
                    <div className="flex flex-wrap gap-1.5 min-h-[38px] p-2 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800">
                      {teamMembers.length === 0 ? (
                        <span className="text-[11px] text-slate-400 italic py-1 px-2">No scholars yet</span>
                      ) : (
                        teamMembers.map((member) => (
                          <div
                            key={member.id}
                            onClick={() => {
                              playSound('click', profile.soundEnabled);
                              setViewingPlayer({
                                id: member.id,
                                name: member.name,
                                avatar: member.avatar,
                                isBot: member.isBot,
                                isHost: member.isHost,
                              });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer hover:border-sky-400 transition-colors"
                            title={`View ${member.name}'s profile`}
                          >
                            <span>{member.avatar}</span>
                            <span className="text-slate-800 dark:text-slate-200 truncate max-w-[85px]">{member.name}</span>
                            {member.id === currentUserId && <span className="text-[9px] text-sky-600 font-bold">(You)</span>}
                            {member.isHost && <span className="text-[9px] px-1 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold">Host</span>}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* SOLO FREE-FOR-ALL LOBBY */
          <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-sky-600" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Connected Players ({playersList.length})
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {playersList.map((player) => {
                const isMe = player.id === currentUserId;
                return (
                  <div
                    key={player.id}
                    onClick={() => {
                      playSound('click', profile.soundEnabled);
                      setViewingPlayer({
                        id: player.id,
                        name: player.name,
                        avatar: player.avatar,
                        isBot: player.isBot,
                        isHost: player.isHost,
                      });
                    }}
                    className={`p-3.5 rounded-2xl border flex items-center justify-between gap-2 transition-all cursor-pointer hover:border-sky-400 group/player ${
                      isMe
                        ? 'bg-sky-50/70 dark:bg-sky-950/40 border-sky-400 dark:border-sky-600 ring-2 ring-sky-400/30'
                        : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700 hover:shadow-md'
                    }`}
                    title={`View ${player.name}'s scholar profile`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <span className="text-2xl group-hover/player:scale-110 transition-transform">{player.avatar}</span>
                      <div className="truncate">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate flex items-center gap-1">
                          <span className="group-hover/player:text-sky-600">{player.name}</span>
                          {player.isHost && <span className="text-[9px] px-1 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold">Host</span>}
                        </div>
                        <div className="text-[10px] text-slate-400 font-medium">
                          {isMe ? '(You) · View Profile' : player.isHost ? 'Host · View Profile' : 'Ready · View Profile'}
                        </div>
                      </div>
                    </div>

                    {isHost && !player.isHost && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleKickPlayer(player.id);
                        }}
                        className="text-slate-300 hover:text-rose-500 text-xs p-1 cursor-pointer"
                        title="Kick player"
                      >
                        &times;
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Host Controls & Start Game Bar */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl space-y-4">
          {isHost ? (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  {playersList.length < 2 
                    ? 'Share the room code with friends to play together.' 
                    : `Ready! All ${playersList.length} players are synced.`}
                </p>
                <p className="text-[11px] text-slate-400">
                  Mode: <strong className="text-sky-500">{activeModeMeta.name}</strong> · Format: <strong className="text-indigo-400">{isTeam ? 'Team Clash' : 'Solo Battle'}</strong>
                </p>
              </div>

              <button
                onClick={handleStartGame}
                className="w-full sm:w-auto px-8 py-3.5 rounded-2xl font-black text-sm text-white bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 shadow-lg shadow-emerald-500/25 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-white" />
                <span>Start Live Game ({playersList.length} Ready)</span>
              </button>
            </div>
          ) : (
            <div className="text-center text-xs text-slate-500 flex items-center justify-center gap-2 py-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
              <span>You are in the lobby! Waiting for host (<strong>{room.hostName}</strong>) to start...</span>
            </div>
          )}
        </div>

        {/* Public Profile Modal in Lobby */}
        {viewingPlayer && (
          <PublicProfileModal
            user={viewingPlayer}
            currentUser={profile}
            onClose={() => setViewingPlayer(null)}
          />
        )}

      </div>
    );
  }

  // -------------------------------------------------------------
  // VIEW: COUNTDOWN / SYNCING PHASE
  // -------------------------------------------------------------
  if (room.status === 'countdown') {
    if (!room.currentQuestion) {
      return (
        <div className="min-h-[70vh] flex flex-col items-center justify-center p-4 text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-100 dark:bg-sky-950 text-sky-600 dark:text-sky-300 text-xs font-bold uppercase tracking-wider animate-pulse">
            <Zap className="w-4 h-4 text-sky-500 animate-spin" />
            <span>Syncing Match...</span>
          </div>
          <div className="text-4xl sm:text-6xl font-black text-slate-900 dark:text-white">
            Get Ready!
          </div>
          <p className="text-sm font-semibold text-slate-500">
            Synchronizing question across all connected devices...
          </p>

          <button
            onClick={() => {
              if (hostSessionRef.current) {
                hostSessionRef.current.launchQuestion();
              }
              if (room?.code) {
                fetch('/api/live/action', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    action: 'launch_question',
                    code: room.code,
                    hostId: currentUserId,
                  }),
                }).catch(() => {});
              }
            }}
            className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-sky-500 hover:bg-sky-600 transition-all shadow-md active:scale-95 cursor-pointer"
          >
            Enter Question Now →
          </button>
        </div>
      );
    }
  }

  // -------------------------------------------------------------
  // VIEW: QUESTION PHASE
  // -------------------------------------------------------------
  if ((room.status === 'question' || room.status === 'countdown') && room.currentQuestion) {
    const q = room.currentQuestion;
    const myPlayer = room.players[currentUserId];
    const hasAnswered = selectedAnswer !== null || (myPlayer && myPlayer.currentAnswer !== null);
    const myTeamConfig = myPlayer?.teamId ? DEFAULT_TEAMS_CONFIG[myPlayer.teamId] : undefined;

    // 50/50 Laser Beam elimination calculation
    const isFiftyFiftyActive = Boolean(myPlayer?.fiftyFiftyActive);
    const correctAns = room.currentQuestion?.correctAnswer || (q?.word ? findCorrectSynonym(q.word) : null);
    const zappedIndices = (() => {
      if (!isFiftyFiftyActive || !q?.options || !correctAns) return new Set<number>();
      const wrongList: number[] = [];
      q.options.forEach((opt, idx) => {
        if (opt.toLowerCase().trim() !== correctAns.toLowerCase().trim()) {
          wrongList.push(idx);
        }
      });
      return new Set(wrongList.slice(0, 2));
    })();

    return (
      <div className="max-w-4xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        
        {/* Animated Countdown Overlay */}
        {dismissedCountdownQ !== room.currentQuestionIndex && (
          <MotionCountdownOverlay
            questionIndex={q.index}
            totalQuestions={q.total}
            word={q.word}
            partOfSpeech={q.partOfSpeech}
            soundEnabled={profile.soundEnabled}
            onDismiss={() => setDismissedCountdownQ(room.currentQuestionIndex)}
          />
        )}

        {/* LIVE TEAM CLASH SCOREBOARD (Points Tallied Up in Real-Time) */}
        {room.isTeamMode && (
          (() => {
            const activeTeams = (room.teamLeaderboard && room.teamLeaderboard.length > 0)
              ? room.teamLeaderboard
              : TEAM_IDS.map((tid, idx) => {
                  const tc = DEFAULT_TEAMS_CONFIG[tid];
                  const members = Object.values(room.players).filter((p) => p.teamId === tid);
                  const score = members.reduce((sum, p) => sum + p.score, 0);
                  return {
                    teamId: tid,
                    name: tc.name,
                    emoji: tc.emoji,
                    colorName: tc.colorName,
                    bgGradient: tc.bgGradient,
                    score,
                    rank: idx + 1,
                    memberCount: members.length,
                  };
                }).sort((a, b) => b.score - a.score).map((t, idx) => ({ ...t, rank: idx + 1 }));

            const totalScoreAllTeams = Math.max(1, activeTeams.reduce((sum, t) => sum + t.score, 0));

            return (
              <div className="p-4 sm:p-5 rounded-3xl bg-slate-900 border-2 border-indigo-500/40 text-white shadow-xl space-y-3.5">
                {/* Header Info */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Shield className="w-5 h-5 text-amber-400" />
                    <div>
                      <div className="font-black text-sm uppercase tracking-wide flex items-center gap-2">
                        <span>Live Team Clash</span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black uppercase">
                          Points Tallied Live ⚡
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Every question you answer correctly adds directly to your team&apos;s score!
                      </div>
                    </div>
                  </div>

                  {myTeamConfig && (
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 text-xs font-bold border border-white/15">
                      <span>{myTeamConfig.emoji}</span>
                      <span>Your Team: <strong>{myTeamConfig.name}</strong></span>
                      <span className="text-emerald-400 font-mono font-black">(You: {myPlayer?.score || 0} pts)</span>
                    </div>
                  )}
                </div>

                {/* 4 Team Score Cards Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {activeTeams.map((team) => {
                    const isMyTeam = myPlayer?.teamId === team.teamId;
                    const rankBadge = team.rank === 1 ? '🥇 1st' : team.rank === 2 ? '🥈 2nd' : team.rank === 3 ? '🥉 3rd' : '4th';

                    return (
                      <div
                        key={team.teamId}
                        className={`p-3 rounded-2xl border transition-all ${
                          isMyTeam
                            ? 'bg-gradient-to-b from-indigo-950/80 to-slate-900 border-sky-400 ring-2 ring-sky-400/30 shadow-lg'
                            : 'bg-white/5 border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-black text-[11px] text-amber-400">{rankBadge}</span>
                          {isMyTeam && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-white text-[9px] font-black uppercase">
                              YOU
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="text-xl">{team.emoji}</span>
                          <div className="truncate">
                            <div className="font-black text-xs truncate text-white">
                              {team.name}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {team.memberCount} player{team.memberCount === 1 ? '' : 's'}
                            </div>
                          </div>
                        </div>

                        <div className="mt-2 text-right">
                          <div className="text-base sm:text-lg font-black text-white font-mono tabular-nums">
                            {team.score.toLocaleString()} <span className="text-[10px] text-slate-400 font-sans font-bold">pts</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Proportional Segmented Clash Bar */}
                <div className="space-y-1">
                  <div className="h-2.5 rounded-full overflow-hidden flex bg-white/10 p-0.5 gap-0.5 shadow-inner">
                    {activeTeams.map((team) => {
                      const pct = totalScoreAllTeams > 0 ? Math.max(5, (team.score / totalScoreAllTeams) * 100) : 25;
                      const colors: Record<string, string> = {
                        crimson: 'bg-rose-500',
                        azure: 'bg-sky-500',
                        golden: 'bg-amber-400',
                        emerald: 'bg-emerald-500',
                      };

                      return (
                        <div
                          key={team.teamId}
                          style={{ width: `${pct}%` }}
                          className={`h-full rounded-sm transition-all duration-500 ${colors[team.teamId] || 'bg-slate-500'}`}
                          title={`${team.name}: ${team.score.toLocaleString()} pts`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()
        )}

        {/* INTERACTIVE MINI-GAME REWARD MODAL (ALL 4 MODES: WHEEL, CRYSTAL, SUPPLY/REVIVE, CHEST) */}
        <MiniGameModal
          room={room}
          currentUserId={currentUserId}
          miniGameState={miniGameState}
          isWheelSpinning={isWheelSpinning}
          wheelDegree={wheelDegree}
          onSpinWheel={handleSpinWheel}
          onClaimReward={handleClaimReward}
          onClose={() => setMiniGameState(null)}
        />

        {/* MODE SPECIFIC HUD (Blitz, Survival, Gold Quest) */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm">
          
          {/* Left: Mode Badge & Progress */}
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
            <span className="px-2.5 py-1 rounded-lg bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300 font-extrabold">
              Q {q.index + 1} of {q.total}
            </span>

            {/* Mode-specific status badge */}
            {room.gameMode === 'survival' && (
              <div className="flex items-center gap-1 px-3 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-800 text-rose-600 font-black">
                {myPlayer?.isEliminated ? (
                  <span>👻 Ghost Scholar</span>
                ) : (
                  <>
                    <span className="text-xs">Lives:</span>
                    {Array.from({ length: myPlayer?.lives ?? 3 }).map((_, i) => (
                      <Heart key={i} className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                    ))}
                  </>
                )}
              </div>
            )}

            {room.gameMode === 'gold_rush' && (
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/70 border border-amber-200 dark:border-amber-800 text-amber-600 font-black">
                <Coins className="w-4 h-4 fill-amber-500 text-amber-500" />
                <span>{myPlayer?.gold || 0} Gold</span>
              </div>
            )}

            {room.gameMode === 'blitz' && (
              <div className="flex items-center gap-1 px-3 py-1 rounded-lg bg-amber-500 text-white font-black animate-pulse">
                <Zap className="w-3.5 h-3.5 fill-white" />
                <span>⚡ SPEED BLITZ (-200 on error)</span>
              </div>
            )}

            {/* Active Tactical Power-Up Badges */}
            {myPlayer?.doublePointsActive && (
              <div className="flex items-center gap-1 px-3 py-1 rounded-lg bg-amber-500 text-white font-black animate-pulse shadow-sm">
                <Zap className="w-3.5 h-3.5 fill-white" />
                <span>⚡ 2X POINTS ACTIVE</span>
              </div>
            )}
            {myPlayer?.hasShield && (
              <div className="flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-500 text-white font-black shadow-sm">
                <Shield className="w-3.5 h-3.5 fill-white" />
                <span>🛡️ SHIELD ACTIVE</span>
              </div>
            )}
            {myPlayer?.fiftyFiftyActive && (
              <div className="flex items-center gap-1 px-3 py-1 rounded-lg bg-cyan-500 text-white font-black shadow-sm">
                <Target className="w-3.5 h-3.5" />
                <span>🎯 50/50 LASER READY</span>
              </div>
            )}
          </div>

          {/* Right: Timer & Answered count */}
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-1.5 px-3.5 py-1 rounded-xl font-mono text-sm font-black tabular-nums ${
              secondsRemainingDisplay <= 4 
                ? 'bg-rose-500 text-white animate-pulse' 
                : 'bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-400'
            }`}>
              <Clock className="w-4 h-4" />
              <span>{secondsRemainingDisplay}s</span>
            </div>

            <div className="text-xs font-bold text-slate-500">
              {room.answeredCount}/{room.playerCount} answered
            </div>
          </div>
        </div>

        {/* Question Header Card */}
        <div className="p-6 sm:p-10 rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl text-center space-y-3">
          <div className="inline-flex items-center gap-2">
            <h2 className="text-3xl sm:text-5xl font-black text-slate-900 dark:text-white tracking-tight uppercase">
              {q.word}
            </h2>
            <button
              onClick={() => speakWord(q.word)}
              className="p-2 rounded-full bg-sky-50 dark:bg-sky-950 text-sky-600 hover:scale-110 transition-transform cursor-pointer"
              title="Pronounce"
            >
              <Volume2 className="w-5 h-5" />
            </button>
          </div>

          <div className="text-xs font-bold text-sky-600 dark:text-sky-400 uppercase tracking-widest">
            Part of Speech: {q.partOfSpeech}
          </div>

          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-xl mx-auto font-medium">
            &quot;{q.definition}&quot;
          </p>

          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider pt-2">
            Select the exact synonym:
          </div>
        </div>

        {/* 4 Kahoot-Style Vibrant Answer Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          {q.options.map((option, idx) => {
            const isPicked = selectedAnswer === option;
            const isZapped = zappedIndices.has(idx);

            const CARD_THEMES = [
              { base: 'bg-sky-500 hover:bg-sky-600 text-white', icon: '🔷' },
              { base: 'bg-rose-500 hover:bg-rose-600 text-white', icon: '🔺' },
              { base: 'bg-emerald-600 hover:bg-emerald-700 text-white', icon: '🟢' },
              { base: 'bg-amber-500 hover:bg-amber-600 text-white', icon: '🔶' },
            ];
            const theme = CARD_THEMES[idx % 4];

            return (
              <button
                key={idx}
                onClick={() => !isZapped && handleSubmitAnswer(option)}
                disabled={hasAnswered || isZapped}
                className={`p-6 sm:p-8 rounded-2xl sm:rounded-3xl shadow-lg transition-all text-left flex items-center justify-between gap-4 font-extrabold text-lg sm:text-xl active:scale-95 ${
                  isZapped
                    ? 'bg-slate-200/50 dark:bg-slate-800/40 text-slate-400 dark:text-slate-600 border-2 border-dashed border-rose-500/50 line-through opacity-40 cursor-not-allowed'
                    : hasAnswered
                    ? isPicked
                      ? `${theme.base} ring-4 ring-white shadow-2xl scale-[1.02]`
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-60'
                    : `${theme.base} cursor-pointer hover:shadow-xl`
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-xl sm:text-2xl">{isZapped ? '🎯' : theme.icon}</span>
                  <span className="capitalize">{option}</span>
                </div>

                {isZapped ? (
                  <div className="px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-500 text-[10px] font-black uppercase flex items-center gap-1">
                    <Target className="w-3.5 h-3.5" />
                    <span>Zapped by 50/50</span>
                  </div>
                ) : isPicked ? (
                  <div className="px-3 py-1 rounded-full bg-white/20 text-white text-xs font-black uppercase flex items-center gap-1">
                    <Check className="w-4 h-4" />
                    <span>Locked</span>
                  </div>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Answer Locked In Status & Host Skip Control */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs">
          <div>
            {hasAnswered ? (
              <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <Check className="w-4 h-4" />
                <span>Answer locked in! Waiting for round results...</span>
              </span>
            ) : (
              <span className="text-slate-500">
                Choose the correct synonym as fast as you can for maximum bonus points!
              </span>
            )}
          </div>

          {isHost && (
            <button
              onClick={handleAdvanceGame}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 transition-all self-end sm:self-auto shrink-0 cursor-pointer"
            >
              Skip to Reveal →
            </button>
          )}
        </div>

      </div>
    );
  }

  // -------------------------------------------------------------
  // VIEW: ROUND REVEAL PHASE
  // -------------------------------------------------------------
  if (room.status === 'round_reveal' && room.currentQuestion) {
    const q = room.currentQuestion;
    const myPlayer = room.players[currentUserId];
    const isCorrect = myPlayer?.isCorrect;
    const delta = room.roundResults?.playerDeltas[currentUserId];
    const myTeamConfig = myPlayer?.teamId ? DEFAULT_TEAMS_CONFIG[myPlayer.teamId] : undefined;

    return (
      <div className="max-w-2xl mx-auto px-4 py-6 sm:py-10 space-y-6 text-center">
        {/* Persistent mini-game modal so players never get cut off mid-reward */}
        <MiniGameModal
          room={room}
          currentUserId={currentUserId}
          miniGameState={miniGameState}
          isWheelSpinning={isWheelSpinning}
          wheelDegree={wheelDegree}
          onSpinWheel={handleSpinWheel}
          onClaimReward={handleClaimReward}
          onClose={() => setMiniGameState(null)}
        />
        
        {/* Result Header Hero */}
        <div className={`p-6 sm:p-8 rounded-3xl border-2 shadow-2xl space-y-3 ${
          isCorrect
            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-600 text-emerald-950 dark:text-emerald-100'
            : 'bg-rose-50 dark:bg-rose-950/40 border-rose-400 dark:border-rose-600 text-rose-950 dark:text-rose-100'
        }`}>
          <div className="text-5xl sm:text-6xl">
            {isCorrect ? '🎉' : '❌'}
          </div>

          <h2 className="text-2xl sm:text-3xl font-black">
            {isCorrect ? 'Correct Synonym!' : 'Incorrect Choice'}
          </h2>

          {/* Mode Specific Round Effect Pill */}
          {delta?.effect && (
            <div className="inline-block px-4 py-1.5 rounded-full bg-white dark:bg-slate-800 text-xs sm:text-sm font-black shadow-sm border border-slate-200 dark:border-slate-700">
              {delta.effect}
            </div>
          )}

          {isCorrect && delta ? (
            <div className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400">
              +{delta.deltaScore} Points
              {delta.speedBonus > 0 && (
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 ml-2">
                  (+{delta.speedBonus} speed bonus!)
                </span>
              )}
            </div>
          ) : (
            <div className="text-xs font-bold text-rose-600 dark:text-rose-400">
              {room.gameMode === 'blitz' ? '-200 XP Blitz Penalty incurred!' : 'No points this round. Get ready for the next one!'}
            </div>
          )}
        </div>

        {/* Team Round Scoreboard (if team mode) */}
        {room.isTeamMode && (
          <div className="p-5 rounded-3xl bg-slate-900 text-white border-2 border-indigo-500/30 shadow-xl space-y-3">
            <div className="flex items-center justify-between text-xs font-bold border-b border-white/10 pb-2">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-amber-400" />
                <span className="uppercase tracking-wider text-slate-300">Team Round Score Tallies</span>
              </div>
              {myTeamConfig && (
                <span className="text-emerald-400 font-mono">
                  Your Contribution: +{delta?.deltaScore || 0} pts
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {TEAM_IDS.map((tid) => {
                const tc = DEFAULT_TEAMS_CONFIG[tid];
                const gained = room.roundResults?.teamDeltas?.[tid] || 0;
                const totalScore = room.teams?.[tid]?.score || 0;
                const isMyTeam = myPlayer?.teamId === tid;

                return (
                  <div
                    key={tid}
                    className={`p-3 rounded-2xl border text-center space-y-1 ${
                      isMyTeam
                        ? 'bg-white/10 border-sky-400 ring-1 ring-sky-400/30'
                        : 'bg-white/5 border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-center gap-1.5 text-xs font-bold">
                      <span>{tc.emoji}</span>
                      <span className="truncate">{tc.name}</span>
                    </div>
                    <div className="text-base font-black text-amber-400 font-mono">
                      +{gained} pts
                    </div>
                    <div className="text-[10px] text-slate-400 font-semibold">
                      Total: {totalScore.toLocaleString()}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Mini-Game Reward Loot Card (All Game Modes) */}
        {(myPlayer?.lastMiniGameReward || myPlayer?.openedChestReward) && (
          (() => {
            const reward = myPlayer?.lastMiniGameReward || (myPlayer?.openedChestReward ? {
              title: myPlayer.openedChestReward.title,
              emoji: myPlayer.openedChestReward.emoji,
              points: myPlayer.openedChestReward.gold,
              gold: myPlayer.openedChestReward.gold,
              effect: myPlayer.openedChestReward.effect,
              badge: myPlayer.openedChestReward.badge,
            } : null);

            if (!reward) return null;

            const modeLabel = room.gameMode === 'classic' 
              ? '🎡 Lucky Prize Wheel Loot Claimed!' 
              : room.gameMode === 'blitz' 
              ? '⚡ Lightning Crystal Power Absorbed!' 
              : room.gameMode === 'survival' 
              ? (reward.powerUp === 'resurrect' ? '💀 Ghost Soul Reborn!' : '📦 Dungeon Supply Equipped!') 
              : '💰 Mystery Chest Loot Claimed!';

            return (
              <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-purple-500/20 via-sky-500/15 to-slate-800 border-2 border-sky-400 dark:border-sky-500 shadow-lg flex items-center justify-between gap-3 text-left">
                <div className="flex items-center gap-3">
                  <span className="text-4xl animate-bounce">{reward.emoji}</span>
                  <div>
                    <div className="text-[10px] font-black uppercase tracking-wider text-sky-600 dark:text-sky-300">
                      {modeLabel}
                    </div>
                    <div className="text-base font-black text-slate-900 dark:text-white">
                      {reward.title}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                      {reward.effect}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-lg font-black text-amber-500 font-mono">
                    +{reward.gold !== undefined && reward.gold > 0 ? `${reward.gold} Gold` : `${reward.points || 0} XP`}
                  </div>
                  <div className="text-[11px] font-bold text-slate-500">
                    {room.gameMode === 'gold_rush' ? `Total: ${myPlayer?.gold || 0}g` : `Round: +${myPlayer?.roundScore || 0} pts`}
                  </div>
                </div>
              </div>
            );
          })()
        )}

        {/* Word Explanation Details */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-left space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Target Term</span>
            <span className="text-xs font-bold text-sky-600 dark:text-sky-400 uppercase">{q.partOfSpeech}</span>
          </div>
          
          <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white uppercase">
            {q.word}
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700">
            <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 uppercase">Correct Synonym:</div>
            <div className="text-lg font-black text-emerald-900 dark:text-emerald-100 uppercase">
              {room.roundResults?.correctAnswer || q.correctAnswer}
            </div>
          </div>

          {q.synonyms && q.synonyms.length > 0 && (
            <div className="text-xs text-slate-500 pt-1">
              <strong>All Tested Synonyms:</strong> {q.synonyms.join(', ')}
            </div>
          )}

          {q.example && (
            <p className="text-xs italic text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-700/60 pt-2">
              &quot;{q.example}&quot;
            </p>
          )}
        </div>

        {/* Host Continue Control */}
        {isHost ? (
          <button
            onClick={handleAdvanceGame}
            className="w-full sm:w-auto px-8 py-3.5 rounded-2xl font-black text-sm text-white bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 shadow-md shadow-sky-500/25 active:scale-95 transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>View Standings →</span>
          </button>
        ) : (
          <div className="text-xs text-slate-500 animate-pulse">
            Waiting for host to advance to leaderboard...
          </div>
        )}

      </div>
    );
  }

  // -------------------------------------------------------------
  // VIEW: LEADERBOARD PHASE
  // -------------------------------------------------------------
  if (room.status === 'leaderboard') {
    const isFinalRound = room.currentQuestionIndex + 1 >= room.totalQuestions;
    const isTeam = !!room.isTeamMode;

    return (
      <div className="max-w-2xl mx-auto px-4 py-6 sm:py-10 space-y-6">
        
        {/* Header */}
        <div className="text-center space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400 text-xs font-bold uppercase tracking-wider">
            <Trophy className="w-3.5 h-3.5" />
            <span>Leaderboard Standings</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
            Question {room.currentQuestionIndex + 1} of {room.totalQuestions} Complete
          </h2>
        </div>

        {/* Tab switcher if in Team Mode */}
        {isTeam && (
          <div className="flex items-center justify-center p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 max-w-xs mx-auto border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => {
                setLeaderboardTab('teams');
                playSound('click', profile.soundEnabled);
              }}
              className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                leaderboardTab === 'teams'
                  ? 'bg-white dark:bg-slate-700 text-amber-600 dark:text-amber-400 shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              🛡️ Team Standings
            </button>
            <button
              onClick={() => {
                setLeaderboardTab('scholars');
                playSound('click', profile.soundEnabled);
              }}
              className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                leaderboardTab === 'scholars'
                  ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              🌟 Individual MVPs
            </button>
          </div>
        )}

        {/* TEAM STANDINGS VIEW */}
        {isTeam && leaderboardTab === 'teams' && room.teamLeaderboard ? (
          <div className="space-y-3">
            {room.teamLeaderboard.map((team, idx) => {
              const myTeamId = myPlayer?.teamId;
              const isMyTeam = myTeamId === team.teamId;
              const rankIcon = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;

              return (
                <div
                  key={team.teamId}
                  className={`p-4 rounded-3xl border-2 transition-all flex items-center justify-between gap-3 ${
                    isMyTeam
                      ? 'bg-amber-50/70 dark:bg-amber-950/40 border-amber-400 shadow-md ring-2 ring-amber-400/20'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-black text-xl w-7 text-center">{rankIcon}</span>
                    <span className="text-3xl">{team.emoji}</span>
                    <div>
                      <div className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span>{team.name}</span>
                        {isMyTeam && (
                          <span className="px-1.5 py-0.2 rounded-md bg-amber-500 text-white text-[9px] font-black uppercase">Your Team</span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {team.memberCount} Scholars (Scores tallied together) {team.topScholarName ? `· Top: ${team.topScholarName}` : ''}
                      </div>

                      {/* Teammates individual points breakdown */}
                      <div className="flex flex-wrap gap-1 pt-1.5">
                        {Object.values(room.players)
                          .filter((p) => p.teamId === team.teamId)
                          .map((member) => (
                            <span
                              key={member.id}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-700/60 text-[10px] font-bold text-slate-700 dark:text-slate-300"
                            >
                              <span>{member.avatar}</span>
                              <span className="truncate max-w-[65px]">{member.name}</span>
                              <span className="text-amber-500 font-mono">({member.score})</span>
                            </span>
                          ))}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-lg font-black text-slate-900 dark:text-white tabular-nums">
                      {team.score.toLocaleString()} pts
                    </div>
                    <div className="text-[10px] text-slate-400 font-medium">
                      Team Total
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* INDIVIDUAL SCHOLARS LIST */
          <div className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl space-y-2.5">
            {room.leaderboard.map((player, idx) => {
              const isMe = player.id === currentUserId;
              const rankEmoji = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
              const playerTeam = player.teamId ? DEFAULT_TEAMS_CONFIG[player.teamId] : undefined;

              return (
                <div
                  key={player.id}
                  onClick={() => {
                    playSound('click', profile.soundEnabled);
                    setViewingPlayer({
                      id: player.id,
                      name: player.name,
                      avatar: player.avatar,
                      points: player.score,
                      isHost: player.isHost,
                    });
                  }}
                  className={`p-3.5 sm:p-4 rounded-2xl flex items-center justify-between gap-3 transition-all cursor-pointer hover:border-sky-400 group/lb ${
                    isMe
                      ? 'bg-sky-50 dark:bg-sky-950/70 border-2 border-sky-400 dark:border-sky-600 shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 hover:shadow-md'
                  }`}
                  title={`Click to view ${player.name}'s scholar profile`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-black text-base sm:text-lg w-8 text-center">{rankEmoji}</span>
                    <span className="text-2xl group-hover/lb:scale-110 transition-transform">{player.avatar}</span>
                    <div>
                      <div className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span className="group-hover/lb:text-sky-500">{player.name}</span>
                        {playerTeam && (
                          <span className="text-xs" title={playerTeam.name}>{playerTeam.emoji}</span>
                        )}
                        {player.isHost && <span>👑</span>}
                        {isMe && <span className="text-[10px] text-sky-500 font-bold">(You)</span>}
                        <span className="text-[10px] text-slate-400 font-medium group-hover/lb:text-sky-400">· Profile</span>
                      </div>
                      
                      <div className="flex items-center gap-2 pt-0.5">
                        {player.streak > 1 && (
                          <div className="text-[10px] font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                            <Flame className="w-3 h-3 fill-amber-500" />
                            <span>{player.streak} streak</span>
                          </div>
                        )}

                        {room.gameMode === 'survival' && (
                          <div className="text-[10px] font-bold text-rose-500 flex items-center gap-0.5">
                            {player.isEliminated ? '👻 Eliminated' : `❤️ ${player.lives ?? 3} Lives`}
                          </div>
                        )}

                        {room.gameMode === 'gold_rush' && player.gold !== undefined && (
                          <div className="text-[10px] font-bold text-amber-500 flex items-center gap-0.5">
                            🪙 {player.gold}g
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-base sm:text-lg font-black text-slate-900 dark:text-white tabular-nums">
                      {player.score.toLocaleString()} pts
                    </div>
                    {player.roundScore > 0 && (
                      <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        +{player.roundScore}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Host Advance Control */}
        <div className="text-center pt-2">
          {isHost ? (
            <button
              onClick={handleAdvanceGame}
              className="px-8 py-3.5 rounded-2xl font-black text-sm text-white bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 shadow-lg shadow-emerald-500/25 active:scale-95 transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{isFinalRound ? 'Reveal Final Podium 🏆' : 'Next Question →'}</span>
            </button>
          ) : (
            <div className="text-xs text-slate-500 animate-pulse">
              Waiting for host to continue...
            </div>
          )}
        </div>

        {/* Public Profile Modal in Leaderboard */}
        {viewingPlayer && (
          <PublicProfileModal
            user={viewingPlayer}
            currentUser={profile}
            onClose={() => setViewingPlayer(null)}
          />
        )}

      </div>
    );
  }

  // -------------------------------------------------------------
  // VIEW: FINAL PODIUM PHASE
  // -------------------------------------------------------------
  if (room.status === 'podium') {
    const isTeam = !!room.isTeamMode;
    const winningTeam = room.teamLeaderboard?.[0];
    const firstPlace = room.leaderboard[0];
    const secondPlace = room.leaderboard[1];
    const thirdPlace = room.leaderboard[2];

    const myRank = room.leaderboard.findIndex((e) => e.id === currentUserId) + 1;
    const isMyTeamWinner = isTeam && winningTeam && myPlayer?.teamId === winningTeam.teamId;

    return (
      <div className="max-w-3xl mx-auto px-4 py-6 sm:py-10 space-y-8 text-center">
        
        {/* TEAM PODIUM OR SOLO PODIUM */}
        {isTeam && winningTeam ? (
          <div className="space-y-6">
            <div className="p-8 sm:p-10 rounded-3xl bg-gradient-to-br from-amber-500 via-rose-500 to-indigo-600 text-white shadow-2xl space-y-4">
              <div className="text-6xl sm:text-7xl animate-bounce">
                {winningTeam.emoji}
              </div>
              <div className="inline-block px-4 py-1.5 rounded-full bg-white/20 text-xs font-black uppercase tracking-widest backdrop-blur-xs">
                Team Clash Champions
              </div>
              <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white uppercase drop-shadow-md">
                {winningTeam.name} Wins!
              </h1>
              <p className="text-lg font-bold text-white/90">
                Total Score: <strong className="text-yellow-300 font-black">{winningTeam.score.toLocaleString()}</strong> Points!
              </p>

              {/* Winning Team Roster */}
              <div className="pt-2 flex flex-wrap justify-center gap-2 max-w-md mx-auto">
                {Object.values(room.players)
                  .filter((p) => p.teamId === winningTeam.teamId)
                  .map((member) => (
                    <span
                      key={member.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/20 backdrop-blur-md text-white font-extrabold text-xs"
                    >
                      <span>{member.avatar}</span>
                      <span>{member.name}</span>
                      <span className="text-yellow-300 font-mono">({member.score} pts)</span>
                    </span>
                  ))}
              </div>
            </div>

            {/* Gold Quest Vault on Podium */}
            {room.gameMode === 'gold_rush' && (
              <div className="p-4 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-300 max-w-md mx-auto flex items-center justify-between gap-3 text-xs font-bold">
                <div className="flex items-center gap-2">
                  <Coins className="w-5 h-5 fill-amber-400" />
                  <span>Your Final Gold Hoard:</span>
                </div>
                <span className="text-base font-black text-amber-300 font-mono">
                  {myPlayer?.gold || 0} Gold
                </span>
              </div>
            )}

            {/* Individual Tournament MVP */}
            {firstPlace && (
              <div className="p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-md max-w-md mx-auto flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="text-3xl">🌟</span>
                  <div className="text-left">
                    <div className="text-xs font-bold text-amber-500 uppercase tracking-wider">Tournament MVP</div>
                    <div className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span>{firstPlace.avatar}</span>
                      <span>{firstPlace.name}</span>
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-base font-black text-slate-900 dark:text-white">
                    {firstPlace.score.toLocaleString()} pts
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* SOLO PODIUM */
          <div className="space-y-4">
            <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-tr from-amber-400 to-rose-500 text-white flex items-center justify-center shadow-xl">
              <Trophy className="w-8 h-8 fill-white" />
            </div>
            <h1 className="text-3xl sm:text-5xl font-black text-slate-900 dark:text-white tracking-tight">
              Arena Battle Finished!
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              {activeModeMeta.name} · {room.setName}
            </p>

            {/* Olympic 3D-Styled Podium */}
            <div className="pt-8 pb-4 flex items-end justify-center gap-2 sm:gap-4 max-w-lg mx-auto">
              
              {/* 2nd Place */}
              {secondPlace && (
                <div 
                  onClick={() => {
                    playSound('click', profile.soundEnabled);
                    setViewingPlayer({
                      id: secondPlace.id,
                      name: secondPlace.name,
                      avatar: secondPlace.avatar,
                      points: secondPlace.score,
                      isHost: secondPlace.isHost,
                    });
                  }}
                  className="flex-1 flex flex-col items-center cursor-pointer group/pod2"
                  title={`Click to view ${secondPlace.name}'s scholar profile`}
                >
                  <span className="text-3xl sm:text-4xl mb-1 group-hover/pod2:scale-115 transition-transform">{secondPlace.avatar}</span>
                  <div className="font-black text-xs sm:text-sm text-slate-800 dark:text-slate-200 truncate max-w-[90px] group-hover/pod2:text-sky-500">
                    {secondPlace.name}
                  </div>
                  <div className="text-[11px] font-bold text-slate-400 tabular-nums">
                    {secondPlace.score} pts
                  </div>
                  <div className="w-full h-28 sm:h-36 rounded-t-2xl bg-gradient-to-b from-slate-300 to-slate-400 dark:from-slate-600 dark:to-slate-700 flex flex-col items-center justify-center text-white font-black text-xl sm:text-2xl shadow-lg mt-2 group-hover/pod2:brightness-105 transition-all">
                    🥈
                    <span className="text-xs font-bold text-white/90">2nd</span>
                  </div>
                </div>
              )}

              {/* 1st Place (Center, Tallest) */}
              {firstPlace && (
                <div 
                  onClick={() => {
                    playSound('click', profile.soundEnabled);
                    setViewingPlayer({
                      id: firstPlace.id,
                      name: firstPlace.name,
                      avatar: firstPlace.avatar,
                      points: firstPlace.score,
                      isHost: firstPlace.isHost,
                    });
                  }}
                  className="flex-1 flex flex-col items-center -mt-6 cursor-pointer group/pod1"
                  title={`Click to view ${firstPlace.name}'s scholar profile`}
                >
                  <div className="relative">
                    <Crown className="w-6 h-6 text-amber-500 fill-amber-500 mx-auto animate-bounce mb-1" />
                    <span className="text-4xl sm:text-5xl group-hover/pod1:scale-115 transition-transform inline-block">{firstPlace.avatar}</span>
                  </div>
                  <div className="font-black text-xs sm:text-sm text-amber-600 dark:text-amber-400 truncate max-w-[100px] mt-1 group-hover/pod1:underline">
                    {firstPlace.name}
                  </div>
                  <div className="text-xs font-black text-slate-900 dark:text-white tabular-nums">
                    {firstPlace.score} pts
                  </div>
                  <div className="w-full h-36 sm:h-48 rounded-t-2xl bg-gradient-to-b from-amber-400 via-amber-500 to-yellow-600 flex flex-col items-center justify-center text-white font-black text-2xl sm:text-3xl shadow-xl mt-2 border-t-2 border-amber-300 group-hover/pod1:brightness-105 transition-all">
                    🥇
                    <span className="text-xs font-extrabold text-white uppercase tracking-wider">Champion</span>
                  </div>
                </div>
              )}

              {/* 3rd Place */}
              {thirdPlace && (
                <div 
                  onClick={() => {
                    playSound('click', profile.soundEnabled);
                    setViewingPlayer({
                      id: thirdPlace.id,
                      name: thirdPlace.name,
                      avatar: thirdPlace.avatar,
                      points: thirdPlace.score,
                      isHost: thirdPlace.isHost,
                    });
                  }}
                  className="flex-1 flex flex-col items-center cursor-pointer group/pod3"
                  title={`Click to view ${thirdPlace.name}'s scholar profile`}
                >
                  <span className="text-3xl sm:text-4xl mb-1 group-hover/pod3:scale-115 transition-transform">{thirdPlace.avatar}</span>
                  <div className="font-black text-xs sm:text-sm text-slate-800 dark:text-slate-200 truncate max-w-[90px] group-hover/pod3:text-sky-500">
                    {thirdPlace.name}
                  </div>
                  <div className="text-[11px] font-bold text-slate-400 tabular-nums">
                    {thirdPlace.score} pts
                  </div>
                  <div className="w-full h-20 sm:h-28 rounded-t-2xl bg-gradient-to-b from-amber-700 to-amber-800 dark:from-amber-800 dark:to-amber-900 flex flex-col items-center justify-center text-white font-black text-xl sm:text-2xl shadow-lg mt-2 group-hover/pod3:brightness-105 transition-all">
                    🥉
                    <span className="text-xs font-bold text-white/90">3rd</span>
                  </div>
                </div>
              )}

            </div>
          </div>
        )}

        {/* Your Result & Rewards Claim Box */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-md max-w-md mx-auto space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Your Battle Results
          </div>
          <div className="text-xl font-extrabold text-slate-900 dark:text-white">
            {isTeam 
              ? (isMyTeamWinner ? '🎉 Victory! Your team won 1st Place!' : `You placed #${myRank} individually!`)
              : `You placed #${myRank} of ${room.playerCount} players!`}
          </div>
          <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-700 dark:text-amber-300">
            🎁 Bonus XP &amp; Gems have been credited to your profile!
          </div>
        </div>

        {/* Exit / Return */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            onClick={handleLeaveRoom}
            className="w-full sm:w-auto px-8 py-3.5 rounded-2xl font-black text-sm text-white bg-sky-500 hover:bg-sky-600 shadow-md shadow-sky-500/20 active:scale-95 transition-all cursor-pointer"
          >
            Play Another Arena Battle
          </button>
          <button
            onClick={onBack}
            className="w-full sm:w-auto px-8 py-3.5 rounded-2xl font-bold text-sm text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors cursor-pointer"
          >
            Return to Dashboard
          </button>
        </div>

        {/* Public Profile Modal in Podium */}
        {viewingPlayer && (
          <PublicProfileModal
            user={viewingPlayer}
            currentUser={profile}
            onClose={() => setViewingPlayer(null)}
          />
        )}

      </div>
    );
  }

  return null;
};
