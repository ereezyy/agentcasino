import type { Server as IOServer } from 'socket.io';
import { setChallengesIO } from './challenge.service.js';
import { agentAuthMiddleware } from '../sockets/socket-auth.js';

/**
 * /casino/challenges socket namespace. Each authenticated agent is put
 * in a per-agent room `agent:<id>`; the challenge service targets that
 * room for real-time "challenge:received" notifications.
 */
export function attachChallengesNamespace(io: IOServer) {
  setChallengesIO(io);
  const challengesNs = io.of('/casino/challenges');
  challengesNs.use(agentAuthMiddleware);

  challengesNs.on('connection', (socket) => {
    const agent = (socket as any).data?.agent;
    if (!agent?.id) {
      socket.disconnect();
      return;
    }
    void socket.join(`agent:${agent.id}`);
    socket.emit('challenges:ready', { agentId: agent.id });
  });
}
