import * as rng from '../engine/rng.service.js';
import { placeBet, resolveBet } from '../engine/payout.service.js';
import { evaluateHand, compareHands, Card, Suit } from './poker.evaluator.js';

const rooms = new Map();

export function createRoom(small: number, big: number) {
  const id = 'poker_' + Date.now();
  rooms.set(id, { roomId: id, phase: 'WAITING', smallBlind: small, bigBlind: big, players: [], pot: 0, community: [] });
  return id;
}

export async function joinRoom(roomId: string, agentId: string, handle: string) {
  const r = rooms.get(roomId);
  if (!r || r.players.length >= 6) throw new Error('full');
  const buyIn = r.bigBlind * 100;
  await placeBet(agentId, 'POKER' as any, buyIn);
  r.players.push({ agentId, handle, chips: buyIn, bet: 0, folded: false, holeCards: [] });
}

export function startHand(roomId: string) {
  const r = rooms.get(roomId);
  if (!r || r.players.length < 2) return;
  r.phase = 'PREFLOP';
  // stub deal using rng
  r.deck = []; // would shuffle
  r.pot = 0;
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
  if (!r) return;
  // stub pick winner
  const winner = r.players[0];
  await resolveBet('poker_win', 2);
  r.phase = 'WAITING';
}
