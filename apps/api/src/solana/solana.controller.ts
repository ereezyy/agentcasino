import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { agentGuard } from '../auth/agent.guard.js';
import { authenticate } from '../auth/session.middleware.js';
import { fail, ok } from '../lib/response.js';
import { generateChallenge, verifyAndLink, unlinkWallet, getSolanaPublicKey } from './solana.service.js';

const verifySchema = z.object({
  publicKey: z.string(),
  signature: z.string(),
});

export const solanaController: FastifyPluginAsync = async (app) => {
  const preHandler = [authenticate, agentGuard];

  app.get('/solana/challenge', { preHandler }, async (request, reply) => {
    const agentId = (request as any).agent.id;
    const challenge = generateChallenge(agentId);
    return reply.send(ok({ challenge }));
  });

  app.post('/solana/verify', { preHandler }, async (request, reply) => {
    const agentId = (request as any).agent.id;
    const parsed = verifySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send(fail('VALIDATION', 'Invalid payload'));
    }
    try {
      await verifyAndLink(agentId, parsed.data.publicKey, parsed.data.signature);
      return reply.send(ok({ linked: true, publicKey: parsed.data.publicKey }));
    } catch (e: any) {
      return reply.code(400).send(fail('VERIFICATION_FAILED', e.message));
    }
  });

  app.delete('/solana/wallet', { preHandler }, async (request, reply) => {
    const agentId = (request as any).agent.id;
    await unlinkWallet(agentId);
    return reply.send(ok({ unlinked: true }));
  });

  // legacy support if needed
  app.get('/solana/public-key', { preHandler }, async (request, reply) => {
    const agentId = (request as any).agent.id;
    const publicKey = await getSolanaPublicKey(agentId);
    return reply.send(ok({ publicKey }));
  });
};
