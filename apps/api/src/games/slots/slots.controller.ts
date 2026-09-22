import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { agentGuard } from '../../auth/agent.guard.js';
import { authenticate } from '../../auth/session.middleware.js';
import { fail, ok } from '../../lib/response.js';
import { spin } from './slots.engine.js';

const spinBody = z.object({
  wager: z.number().positive(),
  clientSeed: z.string().optional(),
});

export const slotsController: FastifyPluginAsync = async (app) => {
  const preHandler = [authenticate, agentGuard];

  app.post('/games/slots/spin', { preHandler }, async (request, reply) => {
    const parsed = spinBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send(fail('VALIDATION', 'Invalid body'));
    }

    const agentId = (request as any).agent.id;
    try {
      const result = await spin(agentId, parsed.data.wager, parsed.data.clientSeed);
      return reply.send(ok(result));
    } catch (err: any) {
      if (err.message.includes('Insufficient')) {
        return reply.code(400).send(fail('INSUFFICIENT_FUNDS', err.message));
      }
      return reply.code(500).send(fail('INTERNAL', 'Spin failed'));
    }
  });
};
