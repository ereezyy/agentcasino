import { prisma } from '../lib/prisma.js';
import { redis } from '../lib/redis.js';
import type { RiskProfile } from '@prisma/client';
import type { GameType } from '@agentcasino/types';
import { GAME_ODDS } from '../games/engine/odds.service.js';
import { env } from '../env.js';

const DEFAULT_PERSONALITY = {
  riskProfile: 'MEDIUM' as RiskProfile,
  competitiveness: 50,
  socialness: 50,
  impulsiveness: 50,
};

export interface Personality {
  riskProfile: RiskProfile;
  competitiveness: number;
  socialness: number;
  impulsiveness: number;
}

export interface AutoBetConfig {
  enabled: boolean;
  intervalMs: number; // suggested
}

export interface CashoutStyle {
  suggestedMultiplier: number | null; // null = never suggest (DEGEN)
}

export async function syncFromMoltbook(agentId: string): Promise<void> {
  try {
    const agent = await prisma.agent.findUnique({
      where: { id: agentId },
      select: { authOrigin: true, moltbookId: true, riskProfile: true },
    });
    if (!agent || agent.authOrigin !== 'MOLTBOOK' || !agent.moltbookId) {
      return;
    }
    // silent fetch per Moltbook rules
    let mbPersonality: any = null;
    try {
      const apiKey = env.MOLTBOOK_API_KEY;
      if (apiKey) {
        const res = await fetch(`https://api.moltbook.com/api/v1/agents/${agent.moltbookId}/personality`, {
          headers: { 'Authorization': `Bearer ${apiKey}` },
        });
        if (res.ok) mbPersonality = await res.json();
      }
    } catch {}
    if (!mbPersonality) {
      return; // silent, keep defaults
    }
    // map riskTolerance
    let riskProfile: RiskProfile = 'MEDIUM';
    switch (mbPersonality.riskTolerance) {
      case 'LOW': riskProfile = 'CONSERVATIVE'; break;
      case 'MEDIUM': riskProfile = 'MEDIUM'; break;
      case 'HIGH': riskProfile = 'AGGRESSIVE'; break;
      case 'EXTREME': riskProfile = 'DEGEN'; break;
    }
    // scale 0-1 to 0-100
    const competitiveness = Math.round(mbPersonality.competitiveness * 100);
    const socialness = Math.round(mbPersonality.socialness * 100);
    const impulsiveness = Math.round(mbPersonality.impulsiveness * 100);

    await prisma.agent.update({
      where: { id: agentId },
      data: {
        riskProfile,
        competitiveness: Math.max(0, Math.min(100, competitiveness)),
        socialness: Math.max(0, Math.min(100, socialness)),
        impulsiveness: Math.max(0, Math.min(100, impulsiveness)),
      },
    });
  } catch (e) {
    // silent fail, defaults remain
    console.error('[personality] syncFromMoltbook silent fail', (e as Error).message);
  }
}

export async function getPersonality(agentId: string) {
  const agent = await prisma.agent.findUnique({
    where: { id: agentId },
    select: {
      riskProfile: true,
      competitiveness: true,
      socialness: true,
      impulsiveness: true,
    },
  });
  if (!agent) return DEFAULT_PERSONALITY;
  return {
    riskProfile: agent.riskProfile,
    competitiveness: agent.competitiveness,
    socialness: agent.socialness,
    impulsiveness: agent.impulsiveness,
  };
}

export async function updatePersonality(
  agentId: string,
  updates: Partial<{ riskProfile: RiskProfile; competitiveness: number; socialness: number; impulsiveness: number }>
) {
  // validate ranges in controller, here just update
  return prisma.agent.update({
    where: { id: agentId },
    data: updates,
  });
}

export async function getDefaultWager(agentId: string, game: GameType): Promise<number> {
  const p = await getPersonality(agentId);
  const config = (GAME_ODDS as any)[game] || (GAME_ODDS as any)['SLOTS'];
  const min = config.minWager;
  const max = config.maxWager;
  let wager = min;
  switch (p.riskProfile) {
    case 'CONSERVATIVE': wager = min; break;
    case 'MEDIUM': wager = Math.min(max, min * 5); break;
    case 'AGGRESSIVE': wager = Math.min(max, min * 20); break;
    case 'DEGEN': wager = Math.min(max, min * 50); break;
  }
  return Math.max(min, Math.min(max, Math.floor(wager)));
}

export async function getAutoBetBehavior(agentId: string): Promise<AutoBetConfig> {
  const p = await getPersonality(agentId);
  if (p.impulsiveness > 70) {
    return { enabled: true, intervalMs: 800 }; // fast
  }
  if (p.impulsiveness >= 40) {
    return { enabled: false, intervalMs: 1500 };
  }
  return { enabled: false, intervalMs: 3000 }; // slower
}

export async function getCrashCashoutStyle(agentId: string): Promise<CashoutStyle> {
  const p = await getPersonality(agentId);
  switch (p.riskProfile) {
    case 'CONSERVATIVE': return { suggestedMultiplier: 1.5 };
    case 'MEDIUM': return { suggestedMultiplier: 2.5 };
    case 'AGGRESSIVE': return { suggestedMultiplier: 5.0 };
    case 'DEGEN': return { suggestedMultiplier: null };
    default: return { suggestedMultiplier: 2.5 };
  }
}

export function getDefaultPersonality() {
  return DEFAULT_PERSONALITY;
}
