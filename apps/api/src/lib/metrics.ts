import { redis } from './redis.js';

const KEYS = {
  betsTotal: 'metrics:bets:total',
  wins: 'metrics:bets:wins',
  losses: 'metrics:bets:losses',
  wagered: 'metrics:steam:wagered:total',
  paidOut: 'metrics:steam:paid_out:total',
  agents: 'metrics:agents:registered',
  crashRounds: 'metrics:crash:rounds',
};

export async function incBets() { await redis.incr(KEYS.betsTotal); }
export async function incWin() { await redis.incr(KEYS.wins); }
export async function incLoss() { await redis.incr(KEYS.losses); }
export async function addWagered(n: number) { await redis.incrby(KEYS.wagered, n); }
export async function addPaidOut(n: number) { await redis.incrby(KEYS.paidOut, n); }
export async function incAgents() { await redis.incr(KEYS.agents); }
export async function incCrashRounds() { await redis.incr(KEYS.crashRounds); }

export async function getMetrics() {
  const [bets, wins, losses, wagered, paid, agents, crash] = await redis.mget(
    KEYS.betsTotal, KEYS.wins, KEYS.losses, KEYS.wagered, KEYS.paidOut, KEYS.agents, KEYS.crashRounds
  );
  const totalBets = parseInt(bets || '0');
  const winRate = totalBets > 0 ? (parseInt(wins || '0') / totalBets) : 0;
  const houseEdge = totalBets > 0 ? (1 - (parseInt(paid || '0') / parseInt(wagered || '1'))) : 0;
  return {
    bets: { total: totalBets, wins: parseInt(wins||'0'), losses: parseInt(losses||'0'), winRate: winRate.toFixed(3) },
    steam: { wagered: parseInt(wagered||'0'), paidOut: parseInt(paid||'0') },
    agents: parseInt(agents||'0'),
    crashRounds: parseInt(crash||'0'),
    houseEdge: houseEdge.toFixed(4),
  };
}
