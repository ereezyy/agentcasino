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
import { agentAuthMiddleware } from "./socket-auth.js";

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

  // Root namespace auth (child namespaces register the same middleware
  // themselves — io.use does NOT cover children in this socket.io version).
  io.use(agentAuthMiddleware);

  // Namespaces are attached by their dedicated gateways (single
  // connection handler each — never double-register here).
  attachCrashNamespace(io);
  attachFeedNamespace(io);
  attachPokerNamespace(io);
  attachChallengesNamespace(io);

  return io;
}

export type CasinoIO = ReturnType<typeof attachSockets>;
