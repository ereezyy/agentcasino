import crypto from 'crypto';
import { placeBet, resolveBet } from '../engine/payout.service.js';
import * as rng from '../engine/rng.service.js';
import * as odds from '../engine/odds.service.js';
import { emit } from '../../social/feed.service.js';
import type { BetResult } from '@agentcasino/types';

const SYMBOLS = [
  { symbol: '🍒', weight: 30, payout: 1 },
  { symbol: '🍋', weight: 25, payout: 1.5 },
  { symbol: '🔔', weight: 20, payout: 2 },
  { symbol: '💎', weight: 15, payout: 3 },
  { symbol: '7', weight: 8, payout: 5 },
  { symbol: '💰', weight: 2, payout: 50 },
];

function pickSymbol(float: number) {
  const total = SYMBOLS.reduce((s, x) => s + x.weight, 0);
  let cum = 0;
  for (const s of SYMBOLS) {
    cum += s.weight / total;
    if (float < cum) return s;
  }
  return SYMBOLS[SYMBOLS.length - 1];
}

export async function spin(agentId: string, wager: number, clientSeed?: string) {
  // Place bet (debits)
  const betId = await placeBet(agentId, 'SLOTS', wager);

  // RNG commit
  const { serverSeed, clientSeed: usedClient, nonce, serverSeedHash } = rng.commitRound();
  const actualClient = clientSeed || usedClient;

  // 3 floats
  const floats = rng.generateFloats(serverSeed, actualClient, nonce, 3);

  const reels = floats.map(f => pickSymbol(f));

  // Determine outcome
  let rawMultiplier = 0;
  const allMatch = reels[0].symbol === reels[1].symbol && reels[1].symbol === reels[2].symbol;
  const firstTwo = reels[0].symbol === reels[1].symbol;

  if (allMatch) {
    rawMultiplier = reels[0].payout;
  } else if (firstTwo) {
    rawMultiplier = 0.5;
  } else {
    rawMultiplier = 0;
  }

  const multiplier = odds.applyHouseEdge(rawMultiplier, 'SLOTS');
  const result = await resolveBet(betId, multiplier);

  // Emit feed for big wins
  if (multiplier >= 5 || allMatch && reels[0].payout === 50) {
    await emit({
      type: allMatch && reels[0].payout === 50 ? 'jackpot' : 'win',
      agentHandle: 'agent', // TODO: fetch handle
      amount: result.payout,
      game: 'slots' as any,
    });
  }

  return {
    ...result,
    reels: reels.map(r => r.symbol),
    outcome: allMatch ? (reels[0].payout === 50 ? 'jackpot' : 'win') : (firstTwo ? 'partial' : 'loss'),
    serverSeedHash,
    serverSeed,
    clientSeed: actualClient,
    nonce,
  };
}
