import type { Prisma, TxType } from "@prisma/client";

/**
 * Append-only transaction ledger. Every balance mutation MUST be paired
 * with a ledger row inside the same transaction (see wallet.service).
 * There is intentionally no update/delete API.
 */
export function recordEntry(
  tx: Prisma.TransactionClient,
  params: { walletId: string; type: TxType; amount: number; gameId?: string },
) {
  return tx.transaction.create({
    data: {
      walletId: params.walletId,
      type: params.type,
      amount: params.amount,
      gameId: params.gameId,
    },
  });
}

export function listEntries(
  tx: Prisma.TransactionClient,
  params: { walletId: string; take: number; skip: number },
) {
  return tx.transaction.findMany({
    where: { walletId: params.walletId },
    orderBy: { createdAt: "desc" },
    take: params.take,
    skip: params.skip,
  });
}
