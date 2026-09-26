import * as rng from '../engine/rng.service.js';
import { placeBet, resolveBet } from '../engine/payout.service.js';
import { evaluateHand, compareHands, Card, Suit } from './poker.evaluator.js';

const rooms = new Map();

function createDeck(): Card[] {
  const deck: Card[] = [];
  const suits: Suit[] = ['H', 'D', 'C', 'S'];
  for (let v = 2; v <= 14; v++) {
    for (const s of suits) deck.push({ suit: s, value: v });
  }
  return deck;
}

function shuffleWithRng(deck: Card[], seedBase: string): Card[] {
  const shuffled = [...deck];
  const n = shuffled.length;
  const floats = rng.generateFloats(seedBase, 'poker-deal', 0, n);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor((floats[i] ?? 0) * (i + 1));
    const tmp = shuffled[i]!;
    shuffled[i] = shuffled[j]!;
    shuffled[j] = tmp;
  }
  return shuffled;
}

export function createRoom(small: number, big: number) {
  const id = 'poker_' + Date.now();
  rooms.set(id, { roomId: id, phase: 'WAITING', smallBlind: small, bigBlind: big, players: [], pot: 0, community: [] });
  return id;
}

export async function joinRoom(roomId: string, agentId: string, handle: string) {
  const r = rooms.get(roomId);
  if (!r || r.players.length >= 6) throw new Error('full');
  const buyIn = r.bigBlind * 100;
  const betId = await placeBet(agentId, 'POKER' as any, buyIn);
  r.players.push({ agentId, handle, chips: buyIn, bet: 0, folded: false, holeCards: [], betId });
}

export function startHand(roomId: string) {
  const r = rooms.get(roomId);
  if (!r || r.players.length < 2) return;
  r.phase = 'PREFLOP';
  const deck = shuffleWithRng(createDeck(), rng.generateServerSeed());
  let idx = 0;
  for (const p of r.players) {
    p.holeCards = [deck[idx++], deck[idx++]];
  }
  r.community = deck.slice(idx, idx + 5);
  r.pot = 0;
}

export function getRoomState(roomId: string) {
  const r = rooms.get(roomId);
  if (!r) return null;
  return {
    roomId: r.roomId,
    phase: r.phase,
    smallBlind: r.smallBlind,
    bigBlind: r.bigBlind,
    pot: r.pot,
    players: r.players.map(
      (p: { agentId: string; handle: string; chips: number; folded: boolean }) => ({
        agentId: p.agentId,
        handle: p.handle,
        chips: p.chips,
        folded: p.folded,
      })
    ),
    community: r.community,
  };
}

export function playerAction(roomId: string, agentId: string, action: string, amount?: number) {
  const r = rooms.get(roomId);
  if (!r) return;
  // stub advance
  if (action === 'FOLD') {
    const p = r.players.find((x: any) => x.agentId === agentId);
    if (p) p.folded = true;
  }
  // advance phase stub
  if (r.phase === 'PREFLOP') r.phase = 'FLOP';
}

export async function resolveShowdown(roomId: string) {
  const r = rooms.get(roomId);
  if (!r || r.players.length < 2) return;

  // Evaluate best 5-card hands from hole + community (basic Texas hold'em sim)
  const results = r.players
    .filter((p: any) => !p.folded)
    .map((p: any) => {
      const handCards: Card[] = [...(p.holeCards || []), ...(r.community || [])];
      const evalRes = evaluateHand(handCards.length >= 5 ? handCards : handCards.slice(0, 5));
      return { player: p, eval: evalRes, score: evalRes.score };
    });

  if (results.length === 0) return;

  results.sort((a: { score: number }, b: { score: number }) => b.score - a.score);
  const top = results[0];
  const winner = top.player;

  // Pot = sum of all buy-ins (each player's chips represents their contribution)
  const totalPot = r.players.reduce((sum: number, p: any) => sum + (p.chips || 0), 0);
  const mult = Math.max(1, totalPot / Math.max(1, winner.chips || 1)); // winner takes the pot

  if (winner.betId) {
    await resolveBet(winner.betId, mult);
  } else {
    // legacy
    await resolveBet('poker_win', 2);
  }

  r.phase = 'WAITING';
  // reset for next hand
  r.players.forEach((p: any) => {
    p.holeCards = [];
    p.folded = false;
    p.bet = 0;
  });
  r.community = [];
  r.pot = 0;

  console.log({
    service: 'agentcasino-api',
    event: 'POKER',
    finished: roomId,
    winner: winner.handle,
    hand: top.eval.description,
    pot: totalPot,
  });
}
