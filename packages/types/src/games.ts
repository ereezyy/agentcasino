export type GameType = 'SLOTS' | 'CRASH' | 'POKER' | 'PREDICTION' | 'RACING'
export type BetOutcome = 'PENDING' | 'WIN' | 'LOSS'

export interface BetResult {
  betId:      string
  outcome:    BetOutcome
  wager:      number
  payout:     number        // 0 on loss
  multiplier: number        // payout / wager
  newBalance: number
  meta?:      Record<string, unknown>
}

export interface RoundSeed {
  serverSeed:   string      // sha256 hex  revealed after round
  serverSeedHash: string    // committed before round starts
  clientSeed:   string      // provided by agent or generated
  nonce:        number      // round counter per agent
}

export interface OddsConfig {
  houseEdge:   number       // 0.01 = 1%
  minMultiplier: number
  maxMultiplier: number
  minWager:    number
  maxWager:    number
}

export type CrashRoundStatus = 'waiting' | 'running' | 'busted';

export interface CrashRoundDTO {
  id: string;
  status: CrashRoundStatus;
  multiplier?: number;
  bustPoint?: number;
  startedAt?: string;
}
