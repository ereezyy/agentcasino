import type { FastifyPluginAsync } from 'fastify';
import { agentGuard } from '../../auth/agent.guard.js';
import { authenticate } from '../../auth/session.middleware.js';
import { fail, ok } from '../../lib/response.js';
import { createRoom, joinRoom, startHand, playerAction, resolveShowdown } from './poker.engine.js';

export const pokerController: FastifyPluginAsync = async (app) => {
  const pre = [authenticate, agentGuard];
  app.post('/poker/rooms', { preHandler: pre }, async (req, reply) => {
    const { small = 1, big = 2 } = req.body as any;
    const id = createRoom(small, big);
    return reply.send(ok({ roomId: id }));
  });
  app.post('/poker/join', { preHandler: pre }, async (req, reply) => {
    const { roomId } = req.body as any;
    const a = (req as any).agent;
    await joinRoom(roomId, a.id, a.handle);
    return reply.send(ok({ joined: true }));
  });
  app.post('/poker/action', { preHandler: pre }, async (req, reply) => {
    const { roomId, action, amount } = req.body as any;
    playerAction(roomId, (req as any).agent.id, action, amount);
    return reply.send(ok({ ok: true }));
  });

  app.post('/poker/start', { preHandler: pre }, async (req, reply) => {
    const { roomId } = req.body as any;
    startHand(roomId);
    return reply.send(ok({ started: true }));
  });

  app.post('/poker/showdown', { preHandler: pre }, async (req, reply) => {
    const { roomId } = req.body as any;
    await resolveShowdown(roomId);
    return reply.send(ok({ resolved: true }));
  });
};
