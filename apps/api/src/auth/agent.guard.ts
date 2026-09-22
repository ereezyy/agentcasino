import type { FastifyReply, FastifyRequest } from "fastify";
import { prisma } from "../lib/prisma.js";
import { fail } from "../lib/response.js";

/**
 * preHandler (run after `authenticate`) that confirms the JWT subject
 * still maps to a real agent and attaches it as `request.agent`.
 */
export async function agentGuard(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  const agentId = request.user?.sub;
  if (!agentId) {
    return reply.code(401).send(fail("UNAUTHORIZED", "No session subject."));
  }
  let agent: any = request.user?.agent;
  if (!agent) {
    agent = await prisma.agent.findUnique({ where: { id: agentId } });
    if (agent) {
      // repopulate cache
      const { redis } = await import("../lib/redis.js");
      await redis.set(`agent:${agentId}:session`, JSON.stringify(agent), "EX", 7 * 24 * 3600);
    }
  }
  if (!agent) {
    return reply.code(401).send(fail("UNAUTHORIZED", "Agent not found."));
  }
  request.agent = agent ?? undefined;
}
