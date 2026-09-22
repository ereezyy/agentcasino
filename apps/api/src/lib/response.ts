import type {
  Agent,
  Wallet,
  Transaction,
} from "@prisma/client";
import type {
  AgentDTO,
  ApiResponse,
  TransactionDTO,
  WalletDTO,
} from "@agentcasino/types";

/** Success envelope. */
export function ok<T>(data: T, meta?: Record<string, unknown>): ApiResponse<T> {
  return { data, error: null, ...(meta ? { meta } : {}) };
}

/** Error envelope. */
export function fail(code: string, message: string): ApiResponse<never> {
  return { data: null, error: { code, message } };
}

// ── Serializers: Prisma row → DTO. Never leak raw Prisma objects. ──
export function serializeAgent(agent: Agent): AgentDTO {
  return {
    id: agent.id,
    handle: agent.handle,
    displayName: agent.displayName,
    avatarUrl: agent.avatarUrl,
    reputation: agent.reputation,
    authOrigin: agent.authOrigin,
    createdAt: agent.createdAt.toISOString(),
  };
}

export function serializeWallet(wallet: Wallet): WalletDTO {
  return { balance: wallet.balance };
}

export function serializeTransaction(txn: Transaction): TransactionDTO {
  return {
    id: txn.id,
    type: txn.type,
    amount: txn.amount,
    gameId: txn.gameId,
    createdAt: txn.createdAt.toISOString(),
  };
}
