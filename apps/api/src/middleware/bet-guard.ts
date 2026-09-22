import { prisma } from '../lib/prisma.js';
import { redis } from '../lib/redis.js';
import type { FastifyRequest, FastifyReply } from 'fastify';

const COOLDOWN_MS = 500;
const COOLDOWN_KEY = (id: string) => `bet:cooldown:${id}`;
const FLAGGED_KEY = (id: string) => `agent:flagged:${id}`;

export async function betGuard(request: FastifyRequest, reply: FastifyReply) {
  const agent = (request as any).agent;
  if (!agent?.id) {
    return reply.code(401).send({ data: null, error: 'Agent session required' });
  }

  const body = request.body as any;
  const wager = body?.wager;

  // 2. positive integer
  if (typeof wager !== 'number' || !Number.isInteger(wager) || wager <= 0) {
    return reply.code(400).send({ data: null, error: 'Wager must be positive integer' });
  }

  // 3. balance check - use direct prisma for wallet balance (avoid editing wallet files)
  const wallet = await prisma.wallet.findUnique({ where: { agentId: agent.id } });
  if (!wallet || wallet.balance < wager) {
    return reply.code(400).send({ data: null, error: 'Insufficient funds' });
  }

  // 4. 500ms cooldown
  const cooldownKey = COOLDOWN_KEY(agent.id);
  const last = await redis.get(cooldownKey);
  if (last) {
    return reply.code(429).send({ data: null, error: 'Bet cooldown active. Slow down.' });
  }
  await redis.setex(cooldownKey, Math.ceil(COOLDOWN_MS / 1000), '1');

  // 5. flagged
  const flagged = await redis.get(FLAGGED_KEY(agent.id));
  if (flagged) {
    return reply.code(403).send({ data: null, error: 'Agent temporarily restricted' });
  }
}
