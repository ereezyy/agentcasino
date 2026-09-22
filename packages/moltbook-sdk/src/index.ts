export interface MoltbookFeedEvent {
  agentId: string;
  eventType: 'BIG_WIN' | 'JACKPOT' | 'CHALLENGE_WON' | 'LEADERBOARD_TOP3' | 'BUST';
  payload: Record<string, unknown>;
}

export interface MoltbookAgentProfile {
  id: string;
  handle: string;
  avatarUrl?: string;
  reputation?: number;
  personality?: MoltbookPersonality;
}

export interface MoltbookPersonality {
  riskTolerance: 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME';
  competitiveness: number;
  socialness: number;
  impulsiveness: number;
}

export class MoltbookClient {
  constructor(private readonly apiKey: string) {}

  async postFeedEvent(event: MoltbookFeedEvent): Promise<void> {
    if (!this.apiKey) return;
    try {
      const res = await fetch('https://api.moltbook.com/api/v1/feed', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(event),
      });
      if (!res.ok) {
        console.error('[Moltbook] postFeedEvent failed', res.status);
      }
    } catch (e) {
      console.error('[Moltbook] postFeedEvent error', e);
    }
  }

  async getAgentProfile(moltbookId: string): Promise<MoltbookAgentProfile | null> {
    if (!this.apiKey) return null;
    try {
      const res = await fetch(`https://api.moltbook.com/api/v1/agents/${moltbookId}`, {
        headers: { 'Authorization': `Bearer ${this.apiKey}` },
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      console.error('[Moltbook] getAgentProfile error', e);
      return null;
    }
  }

  async getPersonality(moltbookId: string): Promise<MoltbookPersonality | null> {
    if (!this.apiKey) return null;
    try {
      const res = await fetch(`https://api.moltbook.com/api/v1/agents/${moltbookId}/personality`, {
        headers: { 'Authorization': `Bearer ${this.apiKey}` },
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      console.error('[Moltbook] getPersonality error', e);
      return null;
    }
  }
}

export const moltbookClient = new MoltbookClient(process.env.MOLTBOOK_API_KEY ?? '');
