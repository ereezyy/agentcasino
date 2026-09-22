import crypto from "node:crypto";
import { prisma } from "../lib/prisma.js";
import { applyDelta, InsufficientFundsError } from "../wallet/wallet.service.js";
import type { CrashRound, CrashBet } from "@prisma/client";

type RoundStatus = "WAITING" | "RUNNING" | "BUSTED";

interface ActiveRound {
  id: string;
  status: RoundStatus;
  serverHash: string;
  serverSeed?: string; // revealed on bust
  nonce: number;
  bustPoint: number;
  startedAt: number; // ms timestamp
  bets: Map<string, { betId: string; agentId: string; wager: number; autoCashout?: number; cashedOut?: number }>;
}

let currentRound: ActiveRound | null = null;
let tickInterval: NodeJS.Timeout | null = null;
let ioRef: any = null; // set later for emitting

export function setIO(io: any) {
  ioRef = io;
}

function sha256(input: string): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

function generateBustPoint(seed: string): number {
  // Simple provably-fair-ish: derive from hash
  const hash = sha256(seed);
  const int = parseInt(hash.substring(0, 8), 16);
  // Bust between ~1.01x and ~10x with house edge bias
  const r = (int % 10000) / 10000;
  const bust = 1 + (1 / (1 - r * 0.95)) * 0.01; // skewed
  return Math.min(10, Math.max(1.01, Math.round(bust * 100) / 100));
}

async function persistRound(round: ActiveRound, status: RoundStatus, bustedAt?: Date) {
  await prisma.crashRound.upsert({
    where: { id: round.id },
    update: {
      status: status as any,
      bustPoint: round.bustPoint,
      startedAt: new Date(round.startedAt),
      bustedAt,
      serverSeed: round.serverSeed,
    },
    create: {
      id: round.id,
      status: status as any,
      serverSeed: round.serverSeed || "",
      serverHash: round.serverHash,
      nonce: round.nonce,
      bustPoint: round.bustPoint,
      startedAt: new Date(round.startedAt),
      bustedAt,
    },
  });
}

export async function startNewRound() {
  if (currentRound && currentRound.status !== "BUSTED") {
    return currentRound;
  }

  const serverSeed = crypto.randomBytes(32).toString("hex");
  const serverHash = sha256(serverSeed);
  const bustPoint = generateBustPoint(serverSeed);

  const round = await prisma.crashRound.create({
    data: {
      status: "WAITING",
      serverSeed,
      serverHash,
      nonce: 0,
      bustPoint,
      startedAt: new Date(),
    },
  });

  currentRound = {
    id: round.id,
    status: "WAITING",
    serverHash,
    serverSeed,
    nonce: 0,
    bustPoint,
    startedAt: Date.now(),
    bets: new Map(),
  };

  await persistRound(currentRound, "WAITING");

  // Start after short delay
  setTimeout(() => {
    if (currentRound && currentRound.id === round.id) {
      currentRound.status = "RUNNING";
      persistRound(currentRound, "RUNNING");
      startTicking();
      if (ioRef) {
        ioRef.of("/casino/crash").emit("crash:tick", { multiplier: 1.0, elapsed: 0 });
      }
    }
  }, 1500);

  return currentRound;
}

function startTicking() {
  if (tickInterval) clearInterval(tickInterval);

  tickInterval = setInterval(async () => {
    if (!currentRound || currentRound.status !== "RUNNING") {
      if (tickInterval) clearInterval(tickInterval);
      return;
    }

    const elapsed = (Date.now() - currentRound.startedAt) / 1000;
    // Multiplier curve: e^(0.18 * t) like the canvas demo
    const multiplier = Math.exp(0.18 * elapsed);

    // Auto cashouts
    for (const [agentId, bet] of currentRound.bets) {
      if (bet.autoCashout && multiplier >= bet.autoCashout && !bet.cashedOut) {
        await cashoutInternal(agentId, multiplier);
      }
    }

    if (multiplier >= currentRound.bustPoint) {
      await bustRound();
      return;
    }

    if (ioRef) {
      ioRef.of("/casino/crash").emit("crash:tick", {
        multiplier: Math.round(multiplier * 100) / 100,
        elapsed: Math.round(elapsed * 100) / 100,
      });
    }
  }, 120);
}

async function bustRound() {
  if (!currentRound) return;

  const round = currentRound;
  round.status = "BUSTED";

  const bustedAt = new Date();

  // Settle remaining bets as losses
  for (const [agentId, bet] of round.bets) {
    if (!bet.cashedOut) {
      // Loss already debited on bet, no credit
      await prisma.crashBet.update({
        where: { id: bet.betId },
        data: { cashoutAt: null, payout: 0 },
      });
      // Feed event could be emitted here
    }
  }

  await persistRound(round, "BUSTED", bustedAt);

  if (ioRef) {
    ioRef.of("/casino/crash").emit("crash:bust", {
      bustPoint: round.bustPoint,
      roundId: round.id,
    });
  }

  currentRound = null;
  if (tickInterval) {
    clearInterval(tickInterval);
    tickInterval = null;
  }

  // Start next round automatically
  setTimeout(() => startNewRound(), 4000);
}

export async function placeBet(agentId: string, wager: number, autoCashout?: number) {
  if (!currentRound || currentRound.status !== "RUNNING") {
    throw new Error("No active round");
  }
  if (wager <= 0) throw new Error("Invalid wager");

  // Debit via wallet
  try {
    await applyDelta({
      agentId,
      amount: -wager,
      type: "BET",
      gameId: currentRound.id,
    });
  } catch (e) {
    if (e instanceof InsufficientFundsError) throw e;
    throw e;
  }

  const betRecord = await prisma.crashBet.create({
    data: {
      roundId: currentRound.id,
      agentId,
      wager,
      autoCashout,
    },
  });

  currentRound.bets.set(agentId, {
    betId: betRecord.id,
    agentId,
    wager,
    autoCashout,
  });

  return {
    betId: betRecord.id,
    roundId: currentRound.id,
    wager,
  };
}

async function cashoutInternal(agentId: string, multiplier: number) {
  if (!currentRound) return null;

  const bet = currentRound.bets.get(agentId);
  if (!bet || bet.cashedOut) return null;

  const payout = Math.floor(bet.wager * multiplier * 100) / 100; // simple, no house edge yet

  await applyDelta({
    agentId,
    amount: payout,
    type: "WIN",
    gameId: currentRound.id,
  });

  await prisma.crashBet.update({
    where: { id: bet.betId },
    data: {
      cashoutAt: multiplier,
      payout,
    },
  });

  bet.cashedOut = multiplier;

  return { betId: bet.betId, payout, multiplier };
}

export async function cashout(agentId: string) {
  if (!currentRound || currentRound.status !== "RUNNING") {
    throw new Error("No active round to cash out");
  }

  const elapsed = (Date.now() - currentRound.startedAt) / 1000;
  const multiplier = Math.exp(0.18 * elapsed);

  if (multiplier >= currentRound.bustPoint) {
    throw new Error("Round already busted");
  }

  const result = await cashoutInternal(agentId, multiplier);
  if (!result) throw new Error("No active bet");

  return result;
}

export function getCurrentRound(): CrashRoundDTO | null {
  if (!currentRound) return null;
  const elapsed = (Date.now() - currentRound.startedAt) / 1000;
  const mult = currentRound.status === "RUNNING" ? Math.exp(0.18 * elapsed) : undefined;

  return {
    id: currentRound.id,
    status: currentRound.status.toLowerCase() as any,
    multiplier: mult ? Math.round(mult * 100) / 100 : undefined,
    bustPoint: currentRound.status === "BUSTED" ? currentRound.bustPoint : undefined,
    startedAt: new Date(currentRound.startedAt).toISOString(),
  };
}

// Bootstrap a round on startup
export async function bootstrapCrash() {
  await startNewRound();
}
