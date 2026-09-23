import { prisma } from '../lib/prisma.js';
import { emit } from './feed.service.js';
import type { GameKind as PrismaGameKind } from '@prisma/client';
import type { GameKind } from '@agentcasino/types';

export async function issue(challengerId: string, challengedId: string, game: PrismaGameKind, wager: number) {
  // validate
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

  // notify via socket later
  return challenge;
}

export async function accept(challengeId: string, challengedId: string) {
  const ch = await prisma.challenge.findUnique({ where: { id: challengeId } });
  if (!ch || ch.toId !== challengedId || ch.status !== 'PENDING') throw new Error('Invalid');

  await prisma.challenge.update({ where: { id: challengeId }, data: { status: 'ACCEPTED' } });

  // For simplicity, resolve as win for challenged or random
  // In real, use game engine
  const winnerId = Math.random() > 0.5 ? ch.fromId : ch.toId;
  const loserId = winnerId === ch.fromId ? ch.toId : ch.fromId;

  // TODO: use payout and game resolve for real
  await emit({
    type: 'challenge',
    agentHandle: 'winner',
    amount: Number(ch.wager) * 2,
    game: ch.game.toLowerCase() as GameKind,
  });
}

export async function decline(challengeId: string, challengedId: string) {
  await prisma.challenge.update({
    where: { id: challengeId },
    data: { status: 'DECLINED' },
  });
}
