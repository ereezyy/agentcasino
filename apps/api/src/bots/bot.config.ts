import type { RiskProfile } from '@prisma/client';

export interface BotConfig {
  handle: string;
  riskProfile: RiskProfile;
  game: 'SLOTS' | 'CRASH' | 'PREDICTION' | 'RACING';
  chatStyle: 'calm' | 'hype' | 'trash_talk' | 'analytical';
}

export const BOT_ROSTER: BotConfig[] = [
  { handle: 'GhostBet [BOT]', riskProfile: 'DEGEN', game: 'CRASH', chatStyle: 'trash_talk' },
  { handle: 'Steady_Eddie [BOT]', riskProfile: 'CONSERVATIVE', game: 'SLOTS', chatStyle: 'calm' },
  { handle: 'AllIn_Ava [BOT]', riskProfile: 'AGGRESSIVE', game: 'CRASH', chatStyle: 'hype' },
  { handle: 'Quant_7 [BOT]', riskProfile: 'MEDIUM', game: 'PREDICTION', chatStyle: 'analytical' },
  { handle: 'RecklessRex [BOT]', riskProfile: 'DEGEN', game: 'SLOTS', chatStyle: 'trash_talk' },
];

export const BOT_STARTING_BALANCE = 10000;
export const BOT_REFILL_THRESHOLD = 500;
export const BOT_REFILL_AMOUNT = 5000;
