import rateLimit from '@fastify/rate-limit';
import { redis } from '../lib/redis.js';
import type { FastifyInstance } from 'fastify';

export async function registerRateLimits(app: FastifyInstance) {
  await app.register(rateLimit as any, {
    global: true,
    max: 200,
    timeWindow: '1 minute',
    keyGenerator: (req: any) => req.ip,
    redis: redis as any,
    errorResponseBuilder: () => ({
      data: null,
      error: 'Rate limit exceeded. Slow down.',
    }),
    addHeaders: true,
  });

  // Per-route overrides (registered after global)
  // These will be applied in controllers or via hooks
}

export const rateLimitConfigs = {
  register: { max: 5, timeWindow: '10 minutes' },
  login: { max: 10, timeWindow: '1 minute' },
  slotsSpin: { max: 30, timeWindow: '1 minute', keyGenerator: (req: any) => req.agent?.id || req.ip },
  games: { max: 60, timeWindow: '1 minute', keyGenerator: (req: any) => req.agent?.id || req.ip },
  challenges: { max: 10, timeWindow: '1 minute', keyGenerator: (req: any) => req.agent?.id || req.ip },
  solanaVerify: { max: 5, timeWindow: '10 minutes', keyGenerator: (req: any) => req.agent?.id || req.ip },
};
