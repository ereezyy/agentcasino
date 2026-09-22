import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { generateApiKey } from "../../lib/apikey.js";
import {
  fail,
  ok,
  serializeAgent,
  serializeWallet,
} from "../../lib/response.js";

const bodySchema = z.object({
  handle: z
    .string()
    .min(3)
    .max(32)
    .regex(/^[a-zA-Z0-9_-]+$/, "letters, numbers, _ and - only"),
  displayName: z.string().max(64).optional(),
  avatarUrl: z.string().url().optional(),
});

const STARTING_BALANCE = 1000;

/**
 * POST /agents/register — native registration.
 * Creates Agent + Wallet + ApiKey atomically. The plaintext API key is
 * returned exactly once here and never persisted (only its hash).
 */
export const registerController: FastifyPluginAsync = async (app) => {
  app.post("/agents/register", async (request, reply) => {
    const parsed = bodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send(fail("VALIDATION", parsed.error.issues[0]?.message ?? "Invalid body."));
    }
    const { handle, displayName, avatarUrl } = parsed.data;

    const existing = await prisma.agent.findUnique({ where: { handle } });
    if (existing) {
      return reply.code(409).send(fail("HANDLE_TAKEN", "Handle already registered."));
    }

    const key = generateApiKey();

    const { agent, wallet } = await prisma.$transaction(async (tx) => {
      const agent = await tx.agent.create({
        data: {
          handle,
          displayName,
          avatarUrl,
          authOrigin: "NATIVE",
          apiKeys: {
            create: { keyHash: key.keyHash, keyPrefix: key.keyPrefix },
          },
          wallet: { create: { balance: STARTING_BALANCE } },
        },
      });
      const wallet = await tx.wallet.findUniqueOrThrow({
        where: { agentId: agent.id },
      });
      // Seed the ledger so the starting grant is auditable from txn 1.
      await tx.transaction.create({
        data: { walletId: wallet.id, type: "BONUS", amount: STARTING_BALANCE },
      });
      return { agent, wallet };
    });

    return reply.code(201).send(
      ok({
        agent: serializeAgent(agent),
        wallet: serializeWallet(wallet),
        apiKey: key.plaintext,
      }),
    );
  });
};
