import * as rng from '../engine/rng.service.js';
import * as odds from '../engine/odds.service.js';
import { placeBet, resolveBet, refundBet } from '../engine/payout.service.js';
import { emit } from '../../social/feed.service.js';
import { handleFor } from '../../lib/agentHandle.js';

type RoundStatus = 'WAITING' | 'RUNNING' | 'BUSTED';

interface ActiveRound {
  id: string;
  status: RoundStatus;
  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  bustPoint: number;
  startedAt: number;
  bets: Map<string, { betId: string; wager: number; cashedOut?: number }>;
}

let currentRound: ActiveRound | null = null;
let tickTimer: NodeJS.Timeout | null = null;
let io: any = null;

export function setCrashIO(socketIO: any) {
  io = socketIO;
}

function broadcast(event: string, payload: any) {
  if (io) {
    io.of('/casino/crash').emit(event, payload);
  }
}

async function startWaitingPhase() {
  const commit = rng.commitRound();
  // serverSeed generated but not exposed in commit (per audit); store for reveal on bust
  const serverSeed = rng.generateServerSeed();
  const bustPoint = odds.crashBustPoint(rng.generateFloat(serverSeed, commit.clientSeed, commit.nonce));

  currentRound = {
    id: 'round_' + Date.now(),
    status: 'WAITING',
    serverSeed,  // internal only
    serverSeedHash: commit.serverSeedHash,
    clientSeed: commit.clientSeed,
    nonce: commit.nonce,
    bustPoint,
    startedAt: Date.now(),
    bets: new Map(),
  };

  broadcast('crash:waiting', {
    roundId: currentRound.id,
    serverSeedHash: currentRound.serverSeedHash,
    endsAt: Date.now() + 5000,
    playerCount: currentRound.bets.size,
  });

  setTimeout(() => startRunningPhase(), 5000);
}

async function startRunningPhase() {
  if (!currentRound) return;
  currentRound.status = 'RUNNING';
  currentRound.startedAt = Date.now();

  if (tickTimer) clearInterval(tickTimer);

  tickTimer = setInterval(async () => {
    if (!currentRound || currentRound.status !== 'RUNNING') return;

    const elapsed = Date.now() - currentRound.startedAt;
    const multiplier = Math.exp(0.00006 * elapsed); // as per spec approx

    if (multiplier >= currentRound.bustPoint) {
      await bustRound();
      return;
    }

    broadcast('crash:tick', {
      multiplier: Math.round(multiplier * 100) / 100,
      elapsed: Math.round(elapsed / 100) / 10,
    });
  }, 100);
}

async function bustRound() {
  if (!currentRound) return;
  const round = currentRound;
  round.status = 'BUSTED';

  if (tickTimer) {
    clearInterval(tickTimer);
    tickTimer = null;
  }

  // Resolve remaining as loss
  for (const [agentId, bet] of round.bets) {
    if (!bet.cashedOut) {
      await resolveBet(bet.betId, 0);
    }
  }

  broadcast('crash:bust', {
    bustPoint: round.bustPoint,
    roundId: round.id,
    serverSeed: round.serverSeed,
    clientSeed: round.clientSeed,
    nonce: round.nonce,
  });

  // Emit feed for big losses if any
  // (simplified)

  currentRound = null;

  setTimeout(startWaitingPhase, 3000);
}

export async function placeBetForCrash(agentId: string, wager: number) {
  if (!currentRound || currentRound.status !== 'WAITING') {
    throw new Error('Bets only accepted in WAITING phase');
  }

  const betId = await placeBet(agentId, 'CRASH', wager);

  currentRound.bets.set(agentId, { betId, wager });

  broadcast('crash:playerBet', { agentId, wager }); // optional

  return { betId, roundId: currentRound.id };
}

export async function cashout(agentId: string) {
  if (!currentRound || currentRound.status !== 'RUNNING') {
    throw new Error('Can only cashout during RUNNING');
  }

  const bet = currentRound.bets.get(agentId);
  if (!bet || bet.cashedOut) {
    throw new Error('No active bet or already cashed');
  }

  const elapsed = Date.now() - currentRound.startedAt;
  const multiplier = Math.exp(0.00006 * elapsed);

  if (multiplier >= currentRound.bustPoint) {
    throw new Error('Round already busted');
  }

  const result = await resolveBet(bet.betId, multiplier);
  bet.cashedOut = multiplier;

  const agentHandle = await handleFor(agentId);

  broadcast('crash:cashout', {
    agentHandle,
    multiplier: Math.round(multiplier * 100) / 100,
    payout: result.payout,
  });

  if (multiplier >= 5) {
    await emit({ type: 'cashout', agentHandle, amount: result.payout, game: 'crash' as any });
  }

  return result;
}

export async function handleDisconnect(agentId: string) {
  if (currentRound && currentRound.status === 'RUNNING') {
    const bet = currentRound.bets.get(agentId);
    if (bet && !bet.cashedOut) {
      await refundBet(bet.betId, 'disconnect');
      currentRound.bets.delete(agentId);
    }
  }
}

export function getCurrentState() {
  if (!currentRound) return null;
  const elapsed = Date.now() - currentRound.startedAt;
  return {
    roundId: currentRound.id,
    status: currentRound.status,
    multiplier: currentRound.status === 'RUNNING' ? Math.round(Math.exp(0.00006 * elapsed) * 100) / 100 : undefined,
    bustPoint: currentRound.status === 'BUSTED' ? currentRound.bustPoint : undefined,
    serverSeedHash: currentRound.serverSeedHash,
    bets: Array.from(currentRound.bets.entries()).map(([id, b]) => ({ agentId: id, wager: b.wager })),
  };
}

// Bootstrap
export function bootstrapCrash() {
  startWaitingPhase();
}
