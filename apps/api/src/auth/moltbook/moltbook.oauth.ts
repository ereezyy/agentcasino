import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import { env } from "../../env.js";
import { prisma } from "../../lib/prisma.js";
import { fail } from "../../lib/response.js";
import type { JwtClaims } from "@agentcasino/types";
import { randomBytes } from "node:crypto";
import { redis } from "../../lib/redis.js";

/**
 * Moltbook OAuth2 path — an OPTIONAL enhancement layer.
 *
 * Phase 1 requirement: when MOLTBOOK_INTEGRATION_ENABLED is false, every
 * Moltbook route returns 503 and the casino runs on native auth alone.
 * The real handshake (verify-identity → sync profile → issue the same
 * JWT as native) is built in Phase 6; there are no provider creds yet,
 * so we do not fake a handshake here.
 */
function disabled(reply: FastifyReply) {
  return reply
    .code(503)
    .send(
      fail(
        "MOLTBOOK_DISABLED",
        "Moltbook integration is disabled. Use native registration.",
      ),
    );
}

export const moltbookController: FastifyPluginAsync = async (app) => {
  app.get("/auth/moltbook", async (_request, reply) => {
    if (!env.MOLTBOOK_INTEGRATION_ENABLED) return disabled(reply);
    const url = new URL(env.MOLTBOOK_AUTH_URL!);
    url.searchParams.set("client_id", env.MOLTBOOK_CLIENT_ID!);
    url.searchParams.set("redirect_uri", env.MOLTBOOK_REDIRECT_URI!);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "identity");

    // CSRF protection: random state stored in redis (short TTL)
    const state = randomBytes(32).toString("base64url");
    await redis.set(`moltbook:state:${state}`, "pending", "EX", 600); // 10 minutes
    url.searchParams.set("state", state);

    return reply.redirect(url.toString());
  });

  app.get("/auth/moltbook/callback", async (request, reply) => {
    if (!env.MOLTBOOK_INTEGRATION_ENABLED) return disabled(reply);

    const { code, state: returnedState } = request.query as { code?: string; state?: string };
    if (!code || !returnedState) {
      return reply.code(400).send(fail("BAD_REQUEST", "Missing code or state"));
    }

    // Verify CSRF state (consume on use)
    const stateKey = `moltbook:state:${returnedState}`;
    const stored = await redis.get(stateKey);
    if (!stored) {
      return reply.code(400).send(fail("CSRF", "Invalid or expired OAuth state"));
    }
    await redis.del(stateKey);

    try {
      // Exchange code for access token (real in Phase 6)
      const tokenRes = await fetch(env.MOLTBOOK_TOKEN_URL!, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: env.MOLTBOOK_CLIENT_ID!,
          client_secret: env.MOLTBOOK_CLIENT_SECRET!,
          code,
          redirect_uri: env.MOLTBOOK_REDIRECT_URI!,
          grant_type: "authorization_code",
        }),
      });
      if (!tokenRes.ok) throw new Error("token exchange failed");
      const tokenData = (await tokenRes.json()) as any;
      const accessToken = tokenData.access_token;

      // Call verify per spec
      const verifyRes = await fetch(env.MOLTBOOK_VERIFY_URL!, {
        method: "POST",
        headers: {
          "X-Moltbook-Identity": accessToken,
        },
      });
      if (!verifyRes.ok) throw new Error("verify failed");
      const identity = (await verifyRes.json()) as any;

      const moltbookId = identity.id;
      const handle = identity.handle || "moltbook_" + moltbookId.slice(0, 8);
      const avatarUrl = identity.avatarUrl || null;
      const reputation = identity.reputation || 0;

      // Upsert agent + atomic wallet + tx if new (per spec)
      const agent = await prisma.$transaction(async (tx) => {
        let existing = await tx.agent.findUnique({ where: { moltbookId } });
        if (existing) return existing;

        const created = await tx.agent.create({
          data: {
            handle,
            displayName: handle,
            avatarUrl,
            moltbookId,
            moltbookReputation: reputation,
            authOrigin: "MOLTBOOK",
          },
        });
        const wallet = await tx.wallet.create({
          data: { agentId: created.id, balance: 1000 },
        });
        await tx.transaction.create({
          data: {
            walletId: wallet.id,
            type: "BONUS",
            amount: 1000,
          },
        });
        return created;
      });

      const claims: JwtClaims = {
        sub: agent.id,
        handle: agent.handle,
        authOrigin: "MOLTBOOK",
      };
      const jwt = await reply.jwtSign(claims);

      // httpOnly cookie (spec)
      const cookie = `agent_jwt=${jwt}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${7*24*3600}`; reply.header("Set-Cookie", cookie);

      return reply.redirect("/lobby?auth=success");
    } catch (err) {
      console.error("Moltbook callback error:", err);
      return reply.code(503).send(fail("SERVICE_UNAVAILABLE", "Moltbook auth failed"));
    }
  });
};
