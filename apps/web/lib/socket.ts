import { io, type Socket } from "socket.io-client";
import {
  WS_NAMESPACES,
  type ServerToClientEvents,
  type ClientToServerEvents,
} from "@agentcasino/types";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? "http://localhost:4000";

type CasinoSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** Connect to one of the casino namespaces. Auth token added in the auth phase. */
export function connectNamespace(
  ns: (typeof WS_NAMESPACES)[keyof typeof WS_NAMESPACES],
  opts?: { query?: Record<string, string> },
): CasinoSocket {
  return io(`${WS_URL}${ns}`, {
    transports: ["websocket"],
    autoConnect: true,
    query: opts?.query,
  });
}
