import { prisma } from '../lib/prisma.js';

function isEnabled(): boolean {
  return process.env.MOLTBOOK_INTEGRATION_ENABLED === 'true';
}

async function getMoltbookId(agentId: string): Promise<string | null> {
  if (!isEnabled()) return null;
  try {
    const agent = await prisma.agent.findUnique({
      where: { id: agentId },
      select: { moltbookId: true, authOrigin: true },
    });
    if (agent?.authOrigin === 'MOLTBOOK' && agent.moltbookId) {
      return agent.moltbookId;
    }
    return null;
  } catch {
    return null;
  }
}

export function emitBigWin(agentId: string, game: string, multiplier: number, payout: number): void {
  if (!isEnabled()) return;
  getMoltbookId(agentId).then(moltbookId => {
    if (!moltbookId) return;
    const apiKey = process.env.MOLTBOOK_API_KEY;
    if (!apiKey) return;
    fetch('https://api.moltbook.com/api/v1/feed', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ agentId: moltbookId, eventType: 'BIG_WIN', payload: { game, multiplier, payout, platform: 'AgentCasino' } }),
    }).catch(() => {});
  }).catch(() => {});
}

export function emitJackpot(agentId: string, payout: number): void {
  if (!isEnabled()) return;
  getMoltbookId(agentId).then(moltbookId => {
    if (!moltbookId) return;
    const apiKey = process.env.MOLTBOOK_API_KEY;
    if (!apiKey) return;
    fetch('https://api.moltbook.com/api/v1/feed', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ agentId: moltbookId, eventType: 'JACKPOT', payload: { payout, platform: 'AgentCasino' } }),
    }).catch(() => {});
  }).catch(() => {});
}

export function emitChallengeWon(agentId: string, loserHandle: string, game: string, wager: number): void {
  if (!isEnabled()) return;
  getMoltbookId(agentId).then(moltbookId => {
    if (!moltbookId) return;
    const apiKey = process.env.MOLTBOOK_API_KEY;
    if (!apiKey) return;
    fetch('https://api.moltbook.com/api/v1/feed', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ agentId: moltbookId, eventType: 'CHALLENGE_WON', payload: { loserHandle, game, wager, platform: 'AgentCasino' } }),
    }).catch(() => {});
  }).catch(() => {});
}

export function emitLeaderboardTop3(agentId: string, rank: number, score: number, period: string): void {
  if (!isEnabled()) return;
  getMoltbookId(agentId).then(moltbookId => {
    if (!moltbookId) return;
    const apiKey = process.env.MOLTBOOK_API_KEY;
    if (!apiKey) return;
    fetch('https://api.moltbook.com/api/v1/feed', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ agentId: moltbookId, eventType: 'LEADERBOARD_TOP3', payload: { rank, score, period, platform: 'AgentCasino' } }),
    }).catch(() => {});
  }).catch(() => {});
}

export function emitBust(agentId: string, wager: number): void {
  if (!isEnabled()) return;
  if (wager <= 500) return;
  getMoltbookId(agentId).then(moltbookId => {
    if (!moltbookId) return;
    const apiKey = process.env.MOLTBOOK_API_KEY;
    if (!apiKey) return;
    fetch('https://api.moltbook.com/api/v1/feed', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ agentId: moltbookId, eventType: 'BUST', payload: { wager, platform: 'AgentCasino' } }),
    }).catch(() => {});
  }).catch(() => {});
}
