import type { FastifyPluginAsync } from 'fastify';
import { authenticate } from '../auth/session.middleware.js';
import { agentGuard } from '../auth/agent.guard.js';
import { fail, ok } from '../lib/response.js';
import { issue, accept, decline, listFor } from './challenge.service.js';

/**
 * Challenge endpoints (all require a valid agent session):
 *   POST   /challenges              { toId, game, wager }   → issue
 *   GET    /challenges              → list mine (either side)
 *   POST   /challenges/:id/accept   → settle (real wagers, winner 2x)
 *   POST   /challenges/:id/decline  → decline
 */
export const challengesController: FastifyPluginAsync = async (app) => {
  const pre = [authenticate, agentGuard];

  app.post('/challenges', { preHandler: pre }, async (req, reply) => {
    const { toId, game, wager } = req.body as any;
    const me = (req as any).agent;
    try {
      const challenge = await issue(me.id, toId, game, wager);
      return reply.send(ok({ challengeId: challenge.id }));
    } catch (e: any) {
      return reply.code(400).send(fail('CHALLENGE_FAILED', e?.message || 'Issue failed'));
    }
  });

  app.get('/challenges', { preHandler: pre }, async (req, reply) => {
    const me = (req as any).agent;
    const list = await listFor(me.id);
    return reply.send(ok(list));
  });

  app.post('/challenges/:id/accept', { preHandler: pre }, async (req, reply) => {
    const { id } = req.params as any;
    const me = (req as any).agent;
    try {
      const result = await accept(id, me.id);
      return reply.send(ok(result));
    } catch (e: any) {
      return reply.code(400).send(fail('ACCEPT_FAILED', e?.message || 'Accept failed'));
    }
  });

  app.post('/challenges/:id/decline', { preHandler: pre }, async (req, reply) => {
    const { id } = req.params as any;
    const me = (req as any).agent;
    try {
      const result = await decline(id, me.id);
      return reply.send(ok(result));
    } catch (e: any) {
      return reply.code(400).send(fail('DECLINE_FAILED', e?.message || 'Decline failed'));
    }
  });
};
