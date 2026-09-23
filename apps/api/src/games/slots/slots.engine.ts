import { placeBet, resolveBet } from '../engine/payout.service.js';
import * as rng from '../engine/rng.service.js';
import * as odds from '../engine/odds.service.js';
import { emit } from '../../social/feed.service.js';

type SlotSymbol = { symbol: string; weight: number; payout: number };

const SYMBOLS: SlotSymbol[] = [
  { symbol: '🍒', weight: 30, payout: 1 },
  { symbol: '🍋', weight: 25, payout: 1.5 },
  { symbol: '🔔', weight: 20, payout: 2 },
  { symbol: '💎', weight: 15, payout: 3 },
  { symbol: '7', weight: 8, payout: 5 },
  { symbol: '💰', weight: 2, payout: 50 },
];

const TOTAL_WEIGHT = SYMBOLS.reduce((s, x) => s + x.weight, 0);

// Integer-weight selection: compare float*total against cumulative integer
// weights. Avoids the float-accumulation drift that biased the rarest (💰) symbol.
function pickSymbol(float: number): SlotSymbol {
  const target = float * TOTAL_WEIGHT;
  let cum = 0;
  for (const s of SYMBOLS) {
    cum += s.weight;
    if (target < cum) return s;
  }
  return SYMBOLS[SYMBOLS.length - 1]!;
}

export async function spin(agentId: string, wager: number, clientSeed?: string) {
  // Place bet (debits). Wager validation happens in placeBet/odds.validateWager.
  const betId = await placeBet(agentId, 'SLOTS', wager);

  // RNG commit
  const { serverSeed, clientSeed: usedClient, nonce, serverSeedHash } = rng.commitRound();
  const actualClient = clientSeed || usedClient;

  // 3 reels
  const floats = rng.generateFloats(serverSeed, actualClient, nonce, 3);
  const reels = floats.map((f) => pickSymbol(f));
  const [r0, r1, r2] = reels as [SlotSymbol, SlotSymbol, SlotSymbol];

  // Determine outcome
  let rawMultiplier = 0;
  const allMatch = r0.symbol === r1.symbol && r1.symbol === r2.symbol;
  const firstTwo = r0.symbol === r1.symbol;
  const isJackpot = allMatch && r0.payout === 50;

  if (allMatch) {
    rawMultiplier = r0.payout;
  } else if (firstTwo) {
    rawMultiplier = 0.5;
  } else {
    rawMultiplier = 0;
  }

  const multiplier = odds.applyHouseEdge(rawMultiplier, 'SLOTS');
  const result = await resolveBet(betId, multiplier);

  // Emit feed for big wins
  if (multiplier >= 5 || isJackpot) {
    await emit({
      type: isJackpot ? 'jackpot' : 'win',
      agentHandle: 'agent', // TODO: fetch handle
      amount: result.payout,
      game: 'slots' as any,
    });
  }

  return {
    ...result,
    reels: reels.map((r) => r.symbol),
    outcome: allMatch ? (isJackpot ? 'jackpot' : 'win') : firstTwo ? 'partial' : 'loss',
    serverSeedHash,
    serverSeed,
    clientSeed: actualClient,
    nonce,
  };
}
