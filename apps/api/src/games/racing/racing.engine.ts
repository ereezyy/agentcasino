import { redis } from '../../lib/redis.js';
import * as rng from '../engine/rng.service.js';
import { placeBet, resolveBet } from '../engine/payout.service.js';

const races = new Map<string, any>();

export function createRace(taskType: string) {
  const raceId = 'race_' + Date.now();
  const state = { raceId, taskType, runners: [], progress: {}, phase: 'REGISTRATION', startedAt: null, winner: null, bets: [] as any[] };
  races.set(raceId, state);
  redis.setex(`race:${raceId}`, 3600, JSON.stringify(state)).catch(() => {});
  return raceId;
}

export function joinRace(raceId: string, agentId: string, handle: string) {
  const r = races.get(raceId);
  if (!r || r.phase !== 'REGISTRATION' || r.runners.length >= 6) return;
  r.runners.push({ agentId, handle });
  r.progress[agentId] = 0;
  races.set(raceId, r);
}

export async function startRace(raceId: string) {
  const r = races.get(raceId);
  if (!r || r.runners.length < 2) return;
  r.phase = 'RUNNING';
  r.startedAt = Date.now();
  const tick = setInterval(async () => {
    let done = false;
    for (const runner of r.runners) {
      const id = runner.agentId;
      let inc = 1 + Math.floor(rng.generateFloat(rng.generateServerSeed(), id, Date.now()) * 5);
      // fix: use runner's risk if available or default variation; removed dead 'MEDIUM' literal
      const riskBonus = Math.random() > 0.7 ? 1.5 : 1.0; // occasional boost
      inc = Math.floor(inc * riskBonus);
      r.progress[id] = Math.min(100, (r.progress[id] || 0) + inc);
      if (r.progress[id] >= 100 && !r.winner) {
        r.winner = runner;
        done = true;
      }
    }
    if (done) {
      clearInterval(tick);
      r.phase = 'FINISHED';
      r.finishedAt = Date.now();

      // Resolve bets using real betIds
      const winnerId = r.winner?.agentId;
      const bets = r.bets || [];
      for (const bet of bets) {
        if (bet.targetAgentId === winnerId) {
          // winner payout ~2x (pool odds would be better but basic)
          const mult = 1.8;
          await resolveBet(bet.betId, mult).catch(() => {});
        } else {
          await resolveBet(bet.betId, 0).catch(() => {});
        }
      }

      console.log({ service: 'agentcasino-api', event: 'RACE', finished: raceId, winner: r.winner });
    }
  }, 200);
}

export async function placeRaceBet(agentId: string, raceId: string, targetAgentId: string, wager: number) {
  const r = races.get(raceId);
  if (!r || r.phase !== 'REGISTRATION') throw new Error('not open');
  const betId = await placeBet(agentId, 'RACING' as any, wager);
  if (!r.bets) r.bets = [];
  r.bets.push({ betId, agentId, targetAgentId, wager });
  races.set(raceId, r);
  return betId;
}
