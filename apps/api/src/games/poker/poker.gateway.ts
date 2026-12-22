import type { Server as IOServer } from 'socket.io';
import { joinRoom, startHand, playerAction, resolveShowdown, getRoomState } from './poker.engine.js';
import { agentAuthMiddleware } from '../../sockets/socket-auth.js';

/**
 * /casino/poker socket namespace. Rooms are keyed by roomId via socket
 * rooms. Auth is enforced by the global JWT handshake middleware
 * (sockets/index.ts), so socket.data.agent is always populated here.
 */
export function attachPokerNamespace(io: IOServer) {
  const pokerNs = io.of('/casino/poker');
  pokerNs.use(agentAuthMiddleware);

  pokerNs.on('connection', async (socket) => {
    const agent = (socket as any).data?.agent;
    if (!agent?.id) {
      socket.emit('poker:error', 'Authentication required');
      socket.disconnect();
      return;
    }

    const roomId = socket.handshake.query.roomId as string | undefined;

    const sendState = (rid: string) => {
      const state = getRoomState(rid);
      if (state) pokerNs.to(rid).emit('poker:state', state);
    };

    socket.on('poker:join', async ({ roomId: rid }: { roomId: string }) => {
      try {
        await joinRoom(rid, agent.id, agent.handle);
        void socket.join(rid);
        sendState(rid);
        socket.emit('poker:joined', { roomId: rid });
      } catch (e: any) {
        socket.emit('poker:error', e?.message || 'Join failed');
      }
    });

    socket.on('poker:start', ({ roomId: rid }: { roomId: string }) => {
      startHand(rid);
      sendState(rid);
    });

    socket.on('poker:action', ({ roomId: rid, action, amount }: { roomId: string; action: string; amount?: number }) => {
      playerAction(rid, agent.id, action, amount);
      sendState(rid);
    });

    socket.on('poker:resolve', async ({ roomId: rid }: { roomId: string }) => {
      await resolveShowdown(rid);
      sendState(rid);
    });

    // If they connected straight to a room, sync state immediately.
    if (roomId) {
      void socket.join(roomId);
      const state = getRoomState(roomId);
      if (state) socket.emit('poker:state', state);
    }
  });
}
