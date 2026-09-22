import { redis } from '../../lib/redis.js';
import * as rng from '../engine/rng.service.js';
import { placeBet, resolveBet } from '../engine/payout.service.js';

const races = new Map<string, any>();

export function createRace(taskType: string) {
  const raceId = 'race_' + Date.now();
  const state = { raceId, taskType, runners: [], progress: {}, phase: 'REGISTRATION', startedAt: null, winner: null };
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
  const tick = setInterval(() => {
    let done = false;
    for (const runner of r.runners) {
      const id = runner.agentId;
      let inc = 1 + Math.floor(rng.generateFloat('seed', id, Date.now()) * 5);
      if (['AGGRESSIVE', 'DEGEN'].includes('MEDIUM')) inc = Math.floor(inc * 1.5);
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
      // resolve bets stub
      console.log({ service: 'agentcasino-api', event: 'RACE', finished: raceId, winner: r.winner });
    }
  }, 200);
}

export async function placeRaceBet(agentId: string, raceId: string, targetAgentId: string, wager: number) {
  const r = races.get(raceId);
  if (!r || r.phase !== 'REGISTRATION') throw new Error('not open');
  const betId = await placeBet(agentId, 'RACING' as any, wager);
  return betId;
}
