import { prisma } from '../../lib/prisma.js';
import { placeBet, resolveBet } from '../engine/payout.service.js';
import { emit } from '../../social/feed.service.js';
import type { GameType } from '@agentcasino/types';

export async function createMarket(creatorId: string, title: string, description: string | undefined, outcomes: string[], closesAt: Date) {
  if (outcomes.length < 2 || outcomes.length > 6) throw new Error('2-6 outcomes');
  if (!title.trim()) throw new Error('title required');
  if (closesAt.getTime() <= Date.now()) throw new Error('closesAt must be future');
  return (prisma as any).market.create({
    data: { creatorId, title, description, outcomes: outcomes as any, closesAt },
  });
}

export async function placeBetOnMarket(agentId: string, marketId: string, outcome: string, wager: number) {
  const market = await (prisma as any).market.findUnique({ where: { id: marketId } });
  if (!market || market.resolvedTo) throw new Error('Market closed or resolved');
  if (!market.outcomes.includes(outcome)) throw new Error('Invalid outcome');
  if (market.closesAt.getTime() < Date.now()) throw new Error('Market closed');

  const betId = await placeBet(agentId, 'PREDICTION' as GameType, wager);
  const mb = await (prisma as any).marketBet.create({
    data: { marketId, agentId, outcome, wager, betId },
  });
  return mb;
}

export async function resolveMarket(marketId: string, winningOutcome: string, resolvedById: string) {
  const market = await (prisma as any).market.findUnique({ where: { id: marketId }, include: { bets: true } });
  if (!market || market.resolvedTo) throw new Error('Invalid market');
  if (!market.outcomes.includes(winningOutcome)) throw new Error('Bad outcome');

  await (prisma as any).market.update({
    where: { id: marketId },
    data: { resolvedTo: winningOutcome, resolvedAt: new Date() },
  });

  const winners = market.bets.filter((b: any) => b.outcome === winningOutcome);
  const totalPool = market.bets.reduce((s: number, b: any) => s + b.wager, 0);
  const winnerPool = winners.reduce((s: number, b: any) => s + b.wager, 0) || 1;
  const houseEdge = 0.02;
  const netPool = Math.floor(totalPool * (1 - houseEdge));

  for (const w of winners) {
    const share = Math.floor((w.wager / winnerPool) * netPool);
    if (share > 0 && w.betId) {
      const mult = share / w.wager;
      const result = await resolveBet(w.betId, mult);
      // persist payout on market bet for history
      await (prisma as any).marketBet.update({
        where: { id: w.id },
        data: { payout: result.payout },
      });
    } else if (share > 0) {
      // fallback for old bets without betId (should not happen post-fix)
      await resolveBet(`pred_${w.id}`, share / w.wager);
    }
  }

  emit({ type: 'MARKET_RESOLVED', marketId, winningOutcome, totalPool } as any);
}

export async function getMarkets(status: 'open' | 'closed' | 'all' = 'open', page = 1, limit = 20) {
  const where = status === 'open' ? { resolvedTo: null } : status === 'closed' ? { resolvedTo: { not: null } } : {};
  return prisma.market.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    skip: (page-1)*limit,
    take: limit,
  });
}

export async function getMarketOdds(marketId: string) {
  const bets = await prisma.marketBet.findMany({ where: { marketId } });
  const total = bets.reduce((s, b) => s + b.wager, 0) || 1;
  const byOutcome: Record<string, number> = {};
  for (const b of bets) {
    byOutcome[b.outcome] = (byOutcome[b.outcome] || 0) + b.wager;
  }
  const odds: Record<string, number> = {};
  for (const o in byOutcome) {
    odds[o] = (byOutcome[o] || 0) / total;
  }
  return odds;
}
