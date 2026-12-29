import { NextRequest, NextResponse } from 'next/server';
import { 
  createRoom, 
  joinRoom, 
  kickPlayer, 
  startGame, 
  submitAnswer, 
  advanceGame, 
  leaveRoom,
  launchQuestionDirect,
  switchTeam,
  autoBalanceTeams,
  updateRoomSettings,
  openPlayerChest,
  claimMiniGameReward,
  getRoom,
  getPublicRoomState 
} from '@/lib/server/live-store';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action } = body;

    if (!action) {
      return NextResponse.json({ error: 'Missing action parameter' }, { status: 400 });
    }

    switch (action) {
      case 'create_room': {
        const { 
          code, 
          hostId, 
          hostName, 
          hostAvatar, 
          words, 
          setName, 
          gameMode, 
          isTeamMode, 
          timePerQuestion, 
          questionCount 
        } = body;

        if (!hostId || !hostName || !words || !Array.isArray(words) || words.length === 0) {
          return NextResponse.json({ error: 'Invalid room creation parameters' }, { status: 400 });
        }

        const room = createRoom({
          code: code ? String(code).trim().toUpperCase() : undefined,
          hostId,
          hostName,
          hostAvatar: hostAvatar || '🎓',
          words,
          setName: setName || 'Custom Vocab Battle',
          gameMode,
          isTeamMode: Boolean(isTeamMode),
          timePerQuestion: Number(timePerQuestion) || undefined,
          questionCount: Number(questionCount) || 10,
        });

        return NextResponse.json({ 
          success: true, 
          code: room.code, 
          room: getPublicRoomState(room, hostId) 
        });
      }

      case 'join_room': {
        const { code, playerId, playerName, playerAvatar, requestedTeamId } = body;
        if (!code || !playerId || !playerName) {
          return NextResponse.json({ error: 'Code, playerId, and playerName are required' }, { status: 400 });
        }

        const room = joinRoom(code, playerId, playerName, playerAvatar, requestedTeamId);
        return NextResponse.json({ 
          success: true, 
          code: room.code, 
          room: getPublicRoomState(room, playerId) 
        });
      }

      case 'switch_team': {
        const { code, playerId, teamId } = body;
        if (!code || !playerId || !teamId) {
          return NextResponse.json({ error: 'Code, playerId, and teamId required' }, { status: 400 });
        }
        const updated = switchTeam(code, playerId, teamId);
        return NextResponse.json({ 
          success: true, 
          room: getPublicRoomState(updated, playerId) 
        });
      }

      case 'auto_balance_teams': {
        const { code, hostId } = body;
        const updated = autoBalanceTeams(code, hostId);
        return NextResponse.json({ 
          success: true, 
          room: getPublicRoomState(updated, hostId) 
        });
      }

      case 'update_settings': {
        const { code, hostId, settings } = body;
        if (!settings) {
          return NextResponse.json({ error: 'Settings object required' }, { status: 400 });
        }
        const updated = updateRoomSettings(code, hostId, settings);
        return NextResponse.json({ 
          success: true, 
          room: getPublicRoomState(updated, hostId) 
        });
      }

      case 'kick_player': {
        const { code, hostId, targetPlayerId } = body;
        const updated = kickPlayer(code, hostId, targetPlayerId);
        return NextResponse.json({ 
          success: true, 
          room: getPublicRoomState(updated, hostId) 
        });
      }

      case 'start_game': {
        const { code, hostId } = body;
        const updated = startGame(code, hostId);
        return NextResponse.json({ 
          success: true, 
          room: getPublicRoomState(updated, hostId) 
        });
      }

      case 'submit_answer': {
        const { code, playerId, answer } = body;
        const updated = submitAnswer(code, playerId, answer);
        return NextResponse.json({ 
          success: true, 
          room: getPublicRoomState(updated, playerId) 
        });
      }

      case 'claim_mini_game':
      case 'open_chest': {
        const { code, playerId, reward } = body;
        const updated = claimMiniGameReward(code, playerId, reward);
        return NextResponse.json({ 
          success: true, 
          room: getPublicRoomState(updated, playerId) 
        });
      }

      case 'advance_game': {
        const { code, hostId } = body;
        const updated = advanceGame(code, hostId);
        return NextResponse.json({ 
          success: true, 
          room: getPublicRoomState(updated, hostId) 
        });
      }

      case 'launch_question': {
        const { code, hostId } = body;
        const updated = launchQuestionDirect(code, hostId);
        return NextResponse.json({ 
          success: true, 
          room: getPublicRoomState(updated, hostId) 
        });
      }

      case 'leave_room': {
        const { code, playerId } = body;
        leaveRoom(code, playerId);
        return NextResponse.json({ success: true });
      }

      default:
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
