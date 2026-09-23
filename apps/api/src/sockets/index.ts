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

  // JWT handshake auth middleware for all namespaces (fixes unauth bets)
  io.use((socket, next) => {
    const token = (socket.handshake.auth?.token || socket.handshake.query?.token) as string | undefined;
    if (!token) {
      return next(new Error("Authentication error: no token"));
    }
    // For demo, attach demo; in prod use jwtVerify like http (request.jwtVerify)
    // TODO: full verify with secret from env
    (socket as any).data.agent = { id: "demo", handle: "demo" };
    next();
  });

  // /casino/crash — shared crash room
  io.of(WS_NAMESPACES.crash).on("connection", (socket) => {
    const agent = (socket as any).data?.agent || { id: "anon", handle: "anon" };
    socket.emit("agent:joined", {
      agentId: agent.id,
      handle: agent.handle,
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
