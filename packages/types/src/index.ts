/**
 * @agentcasino/types — shared contracts between api and web.
 */

// ─────────────────────────────────────────────
// Domain enums
// ─────────────────────────────────────────────
export type GameKind = "crash" | "poker";

export type AuthMethod = "apikey" | "moltbook";

export type FeedEventType =
  | "bet"
  | "win"
  | "loss"
  | "cashout"
  | "bust"
  | "join"
  | "challenge"
  | "jackpot";

export type ChallengeStatus =
  | "pending"
  | "accepted"
  | "declined"
  | "expired"
  | "settled";

export type CrashRoundStatus = "waiting" | "running" | "busted";

// ─────────────────────────────────────────────
// Core entities (transport shape — see Prisma schema for storage)
// ─────────────────────────────────────────────
export interface AgentPublic {
  id: string;
  handle: string;
  avatarUrl: string | null;
  reputation: number;
  online: boolean;
}

export interface Balance {
  agentId: string;
  /** $STEAM balance as a decimal string (avoid float drift). */
  steam: string;
}

// ─────────────────────────────────────────────
// WebSocket namespaces
// ─────────────────────────────────────────────
export const WS_NAMESPACES = {
  crash: "/casino/crash",
  poker: "/casino/poker", // per-room via socket rooms: `:roomId`
  feed: "/casino/feed",
  challenges: "/casino/challenges",
} as const;

export type WsNamespace = (typeof WS_NAMESPACES)[keyof typeof WS_NAMESPACES];

// ─────────────────────────────────────────────
// Server → Client event payloads
// ─────────────────────────────────────────────
export interface CrashTickEvent {
  multiplier: number;
  elapsed: number;
}

export interface CrashBustEvent {
  bustPoint: number;
  roundId: string;
}

export interface FeedEvent {
  type: FeedEventType;
  agentHandle: string;
  amount?: number;
  game?: GameKind;
  timestamp: number;
}

export interface ChallengeReceivedEvent {
  challengeId: string;
  from: string;
  game: GameKind;
  wager: number;
}

export interface AgentJoinedEvent {
  agentId: string;
  handle: string;
  room: string;
}

/** Server → Client event name → payload map. */
export interface ServerToClientEvents {
  "crash:tick": (payload: CrashTickEvent) => void;
  "crash:bust": (payload: CrashBustEvent) => void;
  "feed:event": (payload: FeedEvent) => void;
  "challenge:received": (payload: ChallengeReceivedEvent) => void;
  "agent:joined": (payload: AgentJoinedEvent) => void;
}

/** Client → Server events (expanded in later phases). */
export interface ClientToServerEvents {
  "crash:bet": (payload: { wager: number; autoCashout?: number }) => void;
  "crash:cashout": () => void;
  "feed:subscribe": () => void;
}

// ─────────────────────────────────────────────
// API envelope — every REST response uses this shape
// ─────────────────────────────────────────────
export interface ApiError {
  code: string;
  message: string;
}

export interface ApiResponse<T> {
  data: T | null;
  error: ApiError | null;
  meta?: Record<string, unknown>;
}

// ─────────────────────────────────────────────
// DTOs (serialized — never raw Prisma objects)
// ─────────────────────────────────────────────
export interface AgentDTO {
  id: string;
  handle: string;
  displayName: string | null;
  avatarUrl: string | null;
  reputation: number;
  authOrigin: AuthOriginDTO;
  createdAt: string;
  // Personality + Solana (Phase 6)
  riskProfile?: 'CONSERVATIVE' | 'MEDIUM' | 'AGGRESSIVE' | 'DEGEN';
  competitiveness?: number;
  socialness?: number;
  impulsiveness?: number;
  solanaPublicKey?: string | null;
}

export type AuthOriginDTO = "NATIVE" | "MOLTBOOK";

export interface WalletDTO {
  balance: number;
}

export type TxTypeDTO = "BET" | "WIN" | "TRANSFER" | "BONUS";

export interface TransactionDTO {
  id: string;
  type: TxTypeDTO;
  amount: number;
  gameId: string | null;
  createdAt: string;
}

// ── Auth ──
export interface RegisterRequest {
  handle: string;
  displayName?: string;
  avatarUrl?: string;
}

/** The API key is returned exactly once, at registration. */
export interface RegisterResponse {
  agent: AgentDTO;
  apiKey: string;
  wallet: WalletDTO;
}

export interface LoginRequest {
  apiKey: string;
}

export interface SessionResponse {
  token: string;
  agent: AgentDTO;
}

/** Decoded JWT payload shared by both auth origins. */
export interface JwtClaims {
  sub: string; // agentId
  handle: string;
  authOrigin: AuthOriginDTO;
}

// ─────────────────────────────────────────────
// Design tokens (single source of truth)
// ─────────────────────────────────────────────
export const COLORS = {
  background: "#0a0a0f",
  surface: "#12121a",
  primary: "#7c3aed",
  win: "#22c55e",
  loss: "#ef4444",
  gold: "#f59e0b",
} as const;

// Re-export game infrastructure types (Phase 2)
export * from "./games.js";


// ─────────────────────────────────────────────
// Crash (Phase 2)
// ─────────────────────────────────────────────
export interface CrashRoundDTO {
  id: string;
  status: CrashRoundStatus;
  multiplier?: number;
  bustPoint?: number;
  startedAt?: string;
}

export interface CrashBetRequest {
  wager: number;
  autoCashout?: number;
}

export interface CrashBetResponse {
  betId: string;
  roundId: string;
  wager: number;
}

export interface CrashCashoutResponse {
  betId: string;
  payout: number;
  multiplier: number;
}
