import type { Server as HttpServer } from "node:http";
import { Server as IOServer } from "socket.io";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from "@agentcasino/types";
import { corsOrigins } from "../env.js";
import { attachCrashNamespace } from "../games/crash/crash.gateway.js";
import { attachFeedNamespace } from "../social/feed.gateway.js";
import { attachPokerNamespace } from "../games/poker/poker.gateway.js";
import { attachChallengesNamespace } from "../social/challenges.gateway.js";
import jwt from "jsonwebtoken";
import { env } from "../env.js";

/**
 * Attaches Socket.io to the Fastify HTTP server and registers the
 * four namespaces from the spec. Handlers are stubs at Phase 0 —
 * game engines wire into these in later phases.
 */
export function attachSockets(httpServer: HttpServer) {
  const io = new IOServer<ClientToServerEvents, ServerToClientEvents>(
    httpServer,
    {
      cors: { origin: corsOrigins, credentials: true },
    },
  );

  // JWT handshake auth middleware for all namespaces (fixes unauth bets)
  io.use((socket, next) => {
    const token = (socket.handshake.auth?.token || socket.handshake.query?.token) as string | undefined;
    if (!token) {
      return next(new Error("Authentication error: no token"));
    }
    try {
      const claims = jwt.verify(token, env.JWT_SECRET) as { sub: string; handle: string };
      if (!claims?.sub) {
        return next(new Error("Authentication error: invalid claims"));
      }
      (socket as any).data.agent = { id: claims.sub, handle: claims.handle };
      next();
    } catch (err) {
      return next(new Error("Authentication error: invalid token"));
    }
  });

  // Namespaces are attached by their dedicated gateways (single
  // connection handler each — never double-register here).
  attachCrashNamespace(io);
  attachFeedNamespace(io);
  attachPokerNamespace(io);
  attachChallengesNamespace(io);

  return io;
}

export type CasinoIO = ReturnType<typeof attachSockets>;
