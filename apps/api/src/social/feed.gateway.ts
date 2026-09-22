import type { FastifyPluginAsync } from 'fastify';
import { Server as IOServer } from 'socket.io';
import { getRecent } from './feed.service.js';

export const feedGateway: FastifyPluginAsync = async (app) => {
  // The main attachSockets will handle the namespace
  // This can be used if needed for additional setup
  console.log('Feed gateway registered (namespace handled in sockets)');
};

export function attachFeedNamespace(io: IOServer) {
  const feedNs = io.of('/casino/feed');

  feedNs.on('connection', async (socket) => {
    // Send recent on connect
    const recent = await getRecent(20);
    socket.emit('feed:recent', recent);

    socket.on('feed:subscribe', () => {
      // Already connected to namespace
    });
  });
}
