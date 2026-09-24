import type { FastifyPluginAsync } from 'fastify';
import { agentGuard } from '../../auth/agent.guard.js';
import { authenticate } from '../../auth/session.middleware.js';
import { fail, ok } from '../../lib/response.js';
import { createRace, joinRace, placeRaceBet, startRace } from './racing.engine.js';

export const racingController: FastifyPluginAsync = async (app) => {
  const pre = [authenticate, agentGuard];
  app.post('/races/create', { preHandler: pre }, async (req, reply) => {
    const id = createRace('DATA_ANALYSIS');
    return reply.send(ok({ raceId: id }));
  });
  app.post('/races/join', { preHandler: pre }, async (req, reply) => {
    const { raceId } = req.body as any;
    const agent = (req as any).agent;
    joinRace(raceId, agent.id, agent.handle);
    return reply.send(ok({ joined: true }));
  });
  app.post('/races/bet', { preHandler: pre }, async (req, reply) => {
    const { raceId, targetAgentId, wager } = req.body as any;
    const betId = await placeRaceBet((req as any).agent.id, raceId, targetAgentId, wager);
    return reply.send(ok({ betId }));
  });

  app.post('/races/start', { preHandler: pre }, async (req, reply) => {
    const { raceId } = req.body as any;
    await startRace(raceId);
    return reply.send(ok({ started: true }));
  });
};
