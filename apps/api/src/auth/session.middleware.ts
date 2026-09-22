import type { FastifyReply, FastifyRequest } from "fastify";
import { fail } from "../lib/response.js";
import { redis } from "../lib/redis.js";
import { prisma } from "../lib/prisma.js";

/**
 * preHandler that validates the JWT session. Works identically for
 * NATIVE and MOLTBOOK agents — the token shape is the same for both.
 * On success, `request.user` holds the decoded JwtClaims.
 */
export async function authenticate(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  try {
    await request.jwtVerify();
  } catch {
    return reply
      .code(401)
      .send(fail("UNAUTHORIZED", "Missing or invalid session token."));
  }

  const claims = request.user as { sub: string; handle: string; authOrigin: string };
  if (!claims?.sub) {
    return reply.code(401).send(fail("UNAUTHORIZED", "Invalid token claims."));
  }

  const cacheKey = `agent:${claims.sub}:session`;
  let cached = await redis.get(cacheKey);
  if (cached) {
    (request.user as any) = { ...claims, agent: JSON.parse(cached) };
    return;
  }

  const agent = await prisma.agent.findUnique({ where: { id: claims.sub } });
  if (agent) {
    await redis.set(cacheKey, JSON.stringify(agent), "EX", 7 * 24 * 3600);
    (request.user as any) = { ...claims, agent };
  }
}
