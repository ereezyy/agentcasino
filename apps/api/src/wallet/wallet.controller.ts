import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { authenticate } from "../auth/session.middleware.js";
import { agentGuard } from "../auth/agent.guard.js";
import {
  fail,
  ok,
  serializeTransaction,
  serializeWallet,
} from "../lib/response.js";
import { getHistory, getWalletByAgent } from "./wallet.service.js";

const historyQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

/**
 * Wallet endpoints. Both require a valid session (either auth origin).
 *   GET /wallet          → current balance
 *   GET /wallet/history  → paginated ledger, newest first
 */
export const walletController: FastifyPluginAsync = async (app) => {
  const preHandler = [authenticate, agentGuard];

  app.get("/wallet", { preHandler }, async (request, reply) => {
    const wallet = await getWalletByAgent(request.agent!.id);
    if (!wallet) {
      return reply.code(404).send(fail("NO_WALLET", "Wallet not found."));
    }
    return reply.send(ok(serializeWallet(wallet)));
  });

  app.get("/wallet/history", { preHandler }, async (request, reply) => {
    const q = historyQuery.safeParse(request.query);
    if (!q.success) {
      return reply.code(400).send(fail("VALIDATION", "Invalid pagination."));
    }
    const { page, pageSize } = q.data;
    const { items, total } = await getHistory({
      agentId: request.agent!.id,
      take: pageSize,
      skip: (page - 1) * pageSize,
    });

    return reply.send(
      ok(items.map(serializeTransaction), {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      }),
    );
  });
};
