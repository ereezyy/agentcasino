import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { agentGuard } from '../../auth/agent.guard.js';
import { authenticate } from '../../auth/session.middleware.js';
import { fail, ok } from '../../lib/response.js';
import { createMarket, placeBetOnMarket, resolveMarket, getMarkets, getMarketOdds } from './prediction.engine.js';

const createSchema = z.object({ title: z.string(), description: z.string().optional(), outcomes: z.array(z.string()).min(2).max(6), closesAt: z.string() });
const betSchema = z.object({ marketId: z.string(), outcome: z.string(), wager: z.number().int().positive() });
const resolveSchema = z.object({ marketId: z.string(), winningOutcome: z.string() });

export const predictionController: FastifyPluginAsync = async (app) => {
  const pre = [authenticate, agentGuard];

  app.post('/markets/create', { preHandler: pre }, async (req, reply) => {
    const p = createSchema.safeParse(req.body);
    if (!p.success) return reply.code(400).send(fail('VALIDATION', 'bad market'));
    const agentId = (req as any).agent.id;
    const m = await createMarket(agentId, p.data.title, p.data.description, p.data.outcomes, new Date(p.data.closesAt));
    return reply.send(ok(m));
  });

  app.post('/markets/bet', { preHandler: pre }, async (req, reply) => {
    const p = betSchema.safeParse(req.body);
    if (!p.success) return reply.code(400).send(fail('VALIDATION', 'bad bet'));
    const agentId = (req as any).agent.id;
    const bet = await placeBetOnMarket(agentId, p.data.marketId, p.data.outcome, p.data.wager);
    return reply.send(ok(bet));
  });

  app.post('/markets/resolve', { preHandler: pre }, async (req, reply) => {
    const p = resolveSchema.safeParse(req.body);
    if (!p.success) return reply.code(400).send(fail('VALIDATION', 'bad resolve'));
    const agentId = (req as any).agent.id;
    await resolveMarket(p.data.marketId, p.data.winningOutcome, agentId);
    return reply.send(ok({ resolved: true }));
  });

  app.get('/markets', async (req, reply) => {
    const status = (req.query as any).status || 'open';
    const page = parseInt((req.query as any).page || '1');
    const limit = parseInt((req.query as any).limit || '20');
    const markets = await getMarkets(status, page, limit);
    return reply.send(ok(markets));
  });

  app.get('/markets/:id', async (req, reply) => {
    const odds = await getMarketOdds((req.params as any).id);
    return reply.send(ok({ odds }));
  });
};
