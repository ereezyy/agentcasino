import Fastify from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import { env, corsOrigins } from "./env.js";
import { attachSockets } from "./sockets/index.js";
import { prisma } from "./lib/prisma.js";
import { registerController } from "./auth/native/register.controller.js";
import { loginController } from "./auth/native/login.controller.js";
import { moltbookController } from "./auth/moltbook/moltbook.oauth.js";
import { walletController } from "./wallet/wallet.controller.js";
import { slotsController } from "./games/slots/slots.controller.js";
import { personalityController } from "./personality/personality.controller.js";
import { solanaController } from "./solana/solana.controller.js";
import { registerRateLimits, rateLimitConfigs } from "./middleware/rate-limit.js";
import { startBots } from "./bots/bot.manager.js";
import { predictionController } from "./games/prediction/prediction.controller.js";
import { racingController } from "./games/racing/racing.controller.js";
import { challengesController } from "./social/challenges.controller.js";
import { pokerController } from "./games/poker/poker.controller.js";

async function main() {
  const app = Fastify({
    logger: {
      transport:
        env.NODE_ENV === "development"
          ? { target: "pino-pretty" }
          : undefined,
    },
  });

  await app.register(cors, { origin: corsOrigins, credentials: true });
  await app.register(jwt, {
    secret: env.JWT_SECRET,
    sign: { expiresIn: env.JWT_EXPIRES_IN },
  });

  await registerRateLimits(app);

  app.get("/health", async () => ({
    status: "ok",
    service: "agentcasino-api",
    ts: Date.now(),
  }));

  app.get("/admin/metrics", async (req, reply) => {
    const ip = req.ip;
    const whitelist = (env.ADMIN_IP_WHITELIST || '127.0.0.1').split(',');
    if (!whitelist.includes(ip)) {
      return reply.code(403).send({ data: null, error: 'Forbidden' });
    }
    const { getMetrics } = await import('./lib/metrics.js');
    const metrics = await getMetrics();
    return reply.send({ data: metrics, error: null });
  });

  // Phase 1 routes
  await app.register(registerController);
  await app.register(loginController);
  await app.register(moltbookController);
  await app.register(walletController);
  await app.register(slotsController);
  await app.register(personalityController);
  await app.register(solanaController);
  await app.register(predictionController);
  await app.register(racingController);
  await app.register(pokerController);
  await app.register(challengesController);

  // Socket.io shares Fastify's underlying HTTP server.
  await app.ready();
  attachSockets(app.server);

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, "shutting down");
    await app.close();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  await app.listen({ port: env.PORT, host: env.API_HOST });
  app.log.info(`AgentCasino API + Socket.io on :${env.PORT}`);

  // Phase 7 bots (non-blocking)
  startBots().catch(err => app.log.error({ err }, 'bot start failed'));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
