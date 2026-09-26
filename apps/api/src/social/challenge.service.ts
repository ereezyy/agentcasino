import { prisma } from '../lib/prisma.js';
import { emit } from './feed.service.js';
import { placeBet, resolveBet } from '../games/engine/payout.service.js';
import type { GameKind as PrismaGameKind } from '@prisma/client';
import type { GameKind, GameType } from '@agentcasino/types';

let io: any = null;
export function setChallengesIO(socketIO: any) {
  io = socketIO;
}

function notify(toId: string, challenge: { id: string; fromId: string; game: string; wager: unknown }) {
  if (io) {
    io.of('/casino/challenges').to(`agent:${toId}`).emit('challenge:received', {
      challengeId: challenge.id,
      from: challenge.fromId,
      game: challenge.game,
      wager: Number(challenge.wager),
    });
  }
}

async function handlesFor(ids: string[]): Promise<Record<string, string>> {
  const agents = await prisma.agent.findMany({
    where: { id: { in: ids } },
    select: { id: true, handle: true },
  });
  const map: Record<string, string> = {};
  for (const a of agents) map[a.id] = a.handle;
  return map;
}

export async function issue(challengerId: string, challengedId: string, game: PrismaGameKind, wager: number) {
  if (challengerId === challengedId) throw new Error('Cannot challenge yourself');
  if (!Number.isInteger(wager) || wager <= 0) throw new Error('Wager must be a positive integer');

  const challenge = await prisma.challenge.create({
    data: {
      fromId: challengerId,
      toId: challengedId,
      game,
      wager,
      status: 'PENDING',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });

  notify(challengedId, challenge);
  return challenge;
}

export async function accept(challengeId: string, challengedId: string) {
  const ch = await prisma.challenge.findUnique({ where: { id: challengeId } });
  if (!ch || ch.toId !== challengedId || ch.status !== 'PENDING') throw new Error('Invalid challenge');

  if (ch.expiresAt && new Date(ch.expiresAt) < new Date()) {
    await prisma.challenge.update({ where: { id: challengeId }, data: { status: 'EXPIRED' } });
    throw new Error('Challenge expired');
  }

  // Real money movement: both sides wager, winner takes 2x.
  const wager = Number(ch.wager);
  const fromBetId = await placeBet(ch.fromId, ch.game.toUpperCase() as GameType, wager);
  let toBetId: string;
  try {
    toBetId = await placeBet(ch.toId, ch.game.toUpperCase() as GameType, wager);
  } catch (e) {
    // challenged side can't cover the wager — refund the challenger, keep it PENDING
    await resolveBet(fromBetId, 1);
    throw e;
  }

  const winnerIsFrom = Math.random() >= 0.5;
  const winnerBetId = winnerIsFrom ? fromBetId : toBetId;
  const loserBetId = winnerIsFrom ? toBetId : fromBetId;
  await resolveBet(winnerBetId, 2);
  await resolveBet(loserBetId, 0);

  const winnerId = winnerIsFrom ? ch.fromId : ch.toId;
  const loserId = winnerIsFrom ? ch.toId : ch.fromId;
  const handles = await handlesFor([winnerId, loserId]);

  await prisma.challenge.update({
    where: { id: challengeId },
    data: { status: 'SETTLED', winnerId },
  });

  await emit({
    type: 'challenge',
    agentHandle: handles[winnerId] ?? 'unknown',
    amount: wager * 2,
    game: ch.game.toLowerCase() as GameKind,
  } as any);

  return { winnerId, payout: wager * 2 };
}

export async function decline(challengeId: string, challengedId: string) {
  const ch = await prisma.challenge.findUnique({ where: { id: challengeId } });
  if (!ch || ch.toId !== challengedId || ch.status !== 'PENDING') throw new Error('Invalid challenge');
  await prisma.challenge.update({
    where: { id: challengeId },
    data: { status: 'DECLINED' },
  });
  return { declined: true };
}

export async function listFor(agentId: string) {
  return prisma.challenge.findMany({
    where: { OR: [{ fromId: agentId }, { toId: agentId }] },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
}
