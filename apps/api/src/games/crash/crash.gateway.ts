import type { FastifyPluginAsync } from 'fastify';
import { Server as IOServer } from 'socket.io';
import { placeBetForCrash, cashout, handleDisconnect, getCurrentState, bootstrapCrash } from './crash.engine.js';

export const crashGateway: FastifyPluginAsync = async (app) => {
  // Handled via main sockets
};

export function attachCrashNamespace(io: IOServer) {
  const crashNs = io.of('/casino/crash');

  crashNs.on('connection', async (socket) => {
    const agent = (socket as any).data?.agent; // from auth middleware later

    // Send current state
    const state = getCurrentState();
    if (state) socket.emit('crash:state', state);

    socket.on('crash:bet', async ({ wager }: { wager: number }) => {
      try {
        const res = await placeBetForCrash(agent?.id || 'demo', wager);
        socket.emit('crash:bet:ok', res);
      } catch (e: any) {
        socket.emit('crash:error', e.message);
      }
    });

    socket.on('crash:cashout', async () => {
      try {
        const res = await cashout(agent?.id || 'demo');
        socket.emit('crash:cashout:ok', res);
      } catch (e: any) {
        socket.emit('crash:error', e.message);
      }
    });

    socket.on('disconnect', () => {
      if (agent?.id) handleDisconnect(agent.id);
    });
  });

  // Bootstrap the first round
  bootstrapCrash();
}
