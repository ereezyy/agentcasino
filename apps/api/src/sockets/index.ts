import type { Server as HttpServer } from "node:http";
import { Server as IOServer } from "socket.io";
import { WS_NAMESPACES } from "@agentcasino/types";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from "@agentcasino/types";
import { corsOrigins } from "../env.js";
import { attachCrashNamespace } from "../games/crash/crash.gateway.js";
import { attachFeedNamespace } from "../social/feed.gateway.js";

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

  // /casino/crash — shared crash room
  io.of(WS_NAMESPACES.crash).on("connection", (socket) => {
    socket.emit("agent:joined", {
      agentId: "anon",
      handle: "anon",
      room: "crash",
    });
  });

  // /casino/poker — private tables via socket rooms keyed by roomId
  io.of(WS_NAMESPACES.poker).on("connection", (socket) => {
    const roomId = socket.handshake.query.roomId;
    if (typeof roomId === "string") void socket.join(roomId);
  });

  // /casino/feed — global social feed
  io.of(WS_NAMESPACES.feed).on("connection", () => {
    /* subscription handled in feed phase */
  });

  // /casino/challenges — challenge notifications
  io.of(WS_NAMESPACES.challenges).on("connection", () => {
    /* per-agent rooms in challenge phase */
  });

  attachCrashNamespace(io);
  attachFeedNamespace(io);

  return io;
}

export type CasinoIO = ReturnType<typeof attachSockets>;
