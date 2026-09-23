import type { TxType } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { recordEntry, listEntries } from "./ledger.service.js";

export class InsufficientFundsError extends Error {
  constructor() {
    super("Insufficient $STEAM balance.");
    this.name = "InsufficientFundsError";
  }
}

/** Fetch a wallet by agent id. */
export function getWalletByAgent(agentId: string) {
  return prisma.wallet.findUnique({ where: { agentId } });
}

/**
 * Apply a signed balance change and write the matching ledger entry
 * atomically. Positive credits, negative debits. Rejects overdrafts.
 * This is the ONLY sanctioned way to mutate a balance.
 */
export function applyDelta(params: {
  agentId: string;
  amount: number;
  type: TxType;
  gameId?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const { agentId, amount, type, gameId } = params;

    let updated: any;
    if (amount < 0) {
      // Atomic conditional debit to prevent double-spend / overdraft races.
      // Only succeeds (count===1) if sufficient balance at DB time.
      const debitAmount = -amount;
      const res = await tx.wallet.updateMany({
        where: { agentId, balance: { gte: debitAmount } },
        data: { balance: { decrement: debitAmount } },
      });
      if (res.count !== 1) {
        throw new InsufficientFundsError();
      }
      updated = await tx.wallet.findUniqueOrThrow({ where: { agentId } });
    } else {
      // Credit (or zero): unconditional increment. Fails with Prisma error if no wallet.
      updated = await tx.wallet.update({
        where: { agentId },
        data: { balance: { increment: amount } },
      });
    }

    await recordEntry(tx, {
      walletId: updated.id,
      type,
      amount,
      gameId,
    });
    return updated;
  });
}

/** Paginated ledger for an agent, newest first, with a total count. */
export function getHistory(params: {
  agentId: string;
  take: number;
  skip: number;
}) {
  return prisma.$transaction(async (tx) => {
    const wallet = await tx.wallet.findUniqueOrThrow({
      where: { agentId: params.agentId },
    });
    const [items, total] = await Promise.all([
      listEntries(tx, { walletId: wallet.id, take: params.take, skip: params.skip }),
      tx.transaction.count({ where: { walletId: wallet.id } }),
    ]);
    return { items, total };
  });
}
