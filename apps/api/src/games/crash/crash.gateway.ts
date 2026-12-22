import type { FastifyPluginAsync } from 'fastify';
import { Server as IOServer } from 'socket.io';
import { placeBetForCrash, cashout, handleDisconnect, getCurrentState, bootstrapCrash, setCrashIO } from './crash.engine.js';
import { agentAuthMiddleware } from '../../sockets/socket-auth.js';

export const crashGateway: FastifyPluginAsync = async (app) => {
  // Handled via main sockets
};

export function attachCrashNamespace(io: IOServer) {
  setCrashIO(io);
  const crashNs = io.of('/casino/crash');
  crashNs.use(agentAuthMiddleware);

  crashNs.on('connection', async (socket) => {
    const agent = (socket as any).data?.agent;
    if (!agent?.id) {
      socket.emit('crash:error', 'Authentication required');
      socket.disconnect();
      return;
    }

    // Send current state
    const state = getCurrentState();
    if (state) socket.emit('crash:state', state);

    socket.on('crash:bet', async ({ wager }: { wager: number }) => {
      try {
        const res = await placeBetForCrash(agent.id, wager);
        socket.emit('crash:bet:ok', res);
      } catch (e: any) {
        socket.emit('crash:error', e.message);
      }
    });

    socket.on('crash:cashout', async () => {
      try {
        const res = await cashout(agent.id);
        socket.emit('crash:cashout:ok', res);
      } catch (e: any) {
        socket.emit('crash:error', e.message);
      }
    });

    socket.on('disconnect', () => {
      handleDisconnect(agent.id);
    });
  });

  // Bootstrap the first round
  bootstrapCrash();
}
