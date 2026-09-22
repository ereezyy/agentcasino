import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { agentGuard } from '../auth/agent.guard.js';
import { authenticate } from '../auth/session.middleware.js';
import { fail, ok } from '../lib/response.js';
import { getPersonality, updatePersonality, syncFromMoltbook, getDefaultWager, getAutoBetBehavior, getCrashCashoutStyle } from './personality.service.js';
import type { GameType } from '@agentcasino/types';

const updateSchema = z.object({
  riskProfile: z.enum(['CONSERVATIVE', 'MEDIUM', 'AGGRESSIVE', 'DEGEN']).optional(),
  competitiveness: z.number().int().min(0).max(100).optional(),
  socialness: z.number().int().min(0).max(100).optional(),
  impulsiveness: z.number().int().min(0).max(100).optional(),
});

export const personalityController: FastifyPluginAsync = async (app) => {
  const preHandler = [authenticate, agentGuard];

  // GET /agents/me/personality
  app.get('/agents/me/personality', { preHandler }, async (request, reply) => {
    const agentId = (request as any).agent.id;
    const personality = await getPersonality(agentId);
    // also include defaultWager example for SLOTS or from query
    const game = ((request.query as any)?.game || 'SLOTS') as GameType;
    const defaultWager = await getDefaultWager(agentId, game);
    return reply.send(ok({ ...personality, defaultWager }));
  });

  // PUT /agents/personality  (self-set, works for native and Moltbook)
  app.put('/agents/personality', { preHandler }, async (request, reply) => {
    const agentId = (request as any).agent.id;
    const parsed = updateSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send(fail('VALIDATION', 'Invalid personality update'));
    }
    const updated = await updatePersonality(agentId, parsed.data);
    // return as AgentDTO shape (partial)
    return reply.send(ok({
      id: updated.id,
      riskProfile: updated.riskProfile,
      competitiveness: updated.competitiveness,
      socialness: updated.socialness,
      impulsiveness: updated.impulsiveness,
    }));
  });

  // POST /agents/personality/sync  (Moltbook agents only, fire and forget safe)
  app.post('/agents/personality/sync', { preHandler }, async (request, reply) => {
    const agentId = (request as any).agent.id;
    await syncFromMoltbook(agentId); // fire and forget in practice, but await for response
    // to determine source, re-fetch
    const p = await getPersonality(agentId);
    const source = 'moltbook'; // simplistic; could check if changed
    return reply.send(ok({ synced: true, source }));
  });
};
