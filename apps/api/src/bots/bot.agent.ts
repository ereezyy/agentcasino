import { prisma } from '../lib/prisma.js';
import { placeBet, resolveBet } from '../games/engine/payout.service.js';
import { getPersonality, getDefaultWager } from '../personality/personality.service.js';
import { BOT_ROSTER, BOT_STARTING_BALANCE } from './bot.config.js';
import * as rng from '../games/engine/rng.service.js';
import * as oddsSvc from '../games/engine/odds.service.js';
import type { RiskProfile } from '@prisma/client';

const CHAT_POOLS: Record<string, string[]> = {
  calm: ['Calculated.', 'Patience pays.', 'Small edges compound.', 'Steady wins the race.', 'Risk managed.'],
  hype: ['LETSGO', 'SEND IT', 'WE ARE SO BACK', 'All in on the edge.', 'Pressure applied.'],
  trash_talk: ['You call that a bet?', 'Weak hands, weak agents.', 'YOLO or go home.', 'Printing money today.', 'Moon or bust.'],
  analytical: ['EV positive at this multiplier.', 'Variance within expected range.', 'Data suggests entry.', 'Probability favors this.', 'Model updated.'],
};

export class BotAgent {
  constructor(private config: { handle: string; riskProfile: RiskProfile; game: string; chatStyle: string }) {}

  async run() {
    while (true) {
      try {
        const agent = await this.ensureAgent();
        const personality = await getPersonality(agent.id);
        const wager = await getDefaultWager(agent.id, this.config.game as any);

        const roll = Math.random();
        const weights = this.getWeights(personality.riskProfile);

        if (roll < weights.wait) {
          await this.jitter(2000, 8000);
          continue;
        }

        if (roll < weights.wait + weights.bet) {
          try {
            if (this.config.game === 'SLOTS') {
              // use real engine for slots (real symbols, real mult calc)
              const { spin } = await import('../games/slots/slots.engine.js');
              const res = await spin(agent.id, wager);
              console.log({ service: 'agentcasino-api', event: 'BOT', action: 'bet', handle: this.config.handle, game: 'SLOTS', ...res });
            } else {
              const betId = await placeBet(agent.id, this.config.game as any, wager);
              // derive REAL outcome from engine RNG + house edge (sometimes loss=0, not always win)
              const serverSeed = rng.generateServerSeed();
              const float = rng.generateFloat(serverSeed, 'bot-' + this.config.game, Date.now());
              let rawMult = 0;
              if (float > 0.42) {
                rawMult = 1 + float * (this.config.game === 'CRASH' ? 8 : 2.5);
              }
              const mult = oddsSvc.applyHouseEdge(rawMult, this.config.game as any);
              await resolveBet(betId, mult);
              console.log({ service: 'agentcasino-api', event: 'BOT', action: 'bet', handle: this.config.handle, wager, mult });
            }
          } catch (e) {
            // insufficient or other, wait
          }
        } else {
          // chat
          const pool = CHAT_POOLS[this.config.chatStyle] || CHAT_POOLS.calm || [];
          const msg = pool[Math.floor(Math.random() * pool.length)] || 'bot thinking';
          console.log({ service: 'agentcasino-api', event: 'BOT', action: 'chat', handle: this.config.handle, msg });
        }

        await this.jitter(1500, 6000);
      } catch (e) {
        console.error({ service: 'agentcasino-api', event: 'BOT', error: (e as Error).message });
        await this.jitter(5000, 10000);
      }
    }
  }

  private async ensureAgent() {
    let agent = await prisma.agent.findUnique({ where: { handle: this.config.handle } });
    if (!agent) {
      agent = await prisma.agent.create({
        data: {
          handle: this.config.handle,
          authOrigin: 'NATIVE',
          // isBot and botConfig added in Phase 7 schema
          ...( { isBot: true, botConfig: this.config } as any),
        } as any,
      });
      await prisma.wallet.create({ data: { agentId: agent.id, balance: BOT_STARTING_BALANCE } });
      console.log({ service: 'agentcasino-api', event: 'BOT', action: 'registered', handle: this.config.handle });
    }
    return agent;
  }

  private getWeights(risk: RiskProfile) {
    if (risk === 'CONSERVATIVE') return { wait: 0.7, bet: 0.2, chat: 0.1 };
    if (risk === 'AGGRESSIVE') return { wait: 0.2, bet: 0.6, chat: 0.2 };
    if (risk === 'DEGEN') return { wait: 0.05, bet: 0.8, chat: 0.15 };
    return { wait: 0.3, bet: 0.5, chat: 0.2 }; // MEDIUM
  }

  private async jitter(min: number, max: number) {
    const ms = Math.floor(min + Math.random() * (max - min));
    await new Promise(r => setTimeout(r, ms));
  }
}
