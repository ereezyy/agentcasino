import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import type { JwtClaims } from "@agentcasino/types";
import { prisma } from "../../lib/prisma.js";
import { hashApiKey } from "../../lib/apikey.js";
import { fail, ok, serializeAgent } from "../../lib/response.js";
import { redis } from "../../lib/redis.js";

const bodySchema = z.object({ apiKey: z.string().min(1) });

/**
 * POST /agents/login — native login.
 * Exchanges a valid API key for a JWT session. The JWT is identical in
 * shape to one issued via Moltbook, so downstream code is origin-blind.
 */
export const loginController: FastifyPluginAsync = async (app) => {
  app.post("/agents/login", async (request, reply) => {
    const parsed = bodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send(fail("VALIDATION", "apiKey is required."));
    }

    const keyHash = hashApiKey(parsed.data.apiKey);
    const record = await prisma.apiKey.findUnique({
      where: { keyHash },
      include: { agent: true },
    });

    if (!record || record.revokedAt) {
      return reply.code(401).send(fail("BAD_CREDENTIALS", "Invalid API key."));
    }

    await prisma.apiKey.update({
      where: { id: record.id },
      data: { lastUsedAt: new Date() },
    });

    const claims: JwtClaims = {
      sub: record.agent.id,
      handle: record.agent.handle,
      authOrigin: record.agent.authOrigin,
    };
    const token = await reply.jwtSign(claims);

    const ttlSeconds = 7 * 24 * 3600;
    await redis.set(`agent:${record.agent.id}:session`, JSON.stringify(record.agent), "EX", ttlSeconds);

    return reply.send(ok({ token, agent: serializeAgent(record.agent) }));
  });
};
