import type { GameType, OddsConfig } from '@agentcasino/types'

export const GAME_ODDS: Record<GameType, OddsConfig> = {
  SLOTS: {
    houseEdge: 0.05,
    minMultiplier: 0,
    maxMultiplier: 100,
    minWager: 1,
    maxWager: 1000,
  },
  CRASH: {
    houseEdge: 0.01,
    minMultiplier: 1,
    maxMultiplier: 999,
    minWager: 1,
    maxWager: 5000,
  },
  POKER: {
    houseEdge: 0.03,
    minMultiplier: 0,
    maxMultiplier: 10,
    minWager: 10,
    maxWager: 10000,
  },
  PREDICTION: {
    houseEdge: 0.02,
    minMultiplier: 0,
    maxMultiplier: 50,
    minWager: 1,
    maxWager: 2000,
  },
  RACING: {
    houseEdge: 0.04,
    minMultiplier: 0,
    maxMultiplier: 20,
    minWager: 5,
    maxWager: 3000,
  },
}

export function applyHouseEdge(rawMultiplier: number, game: GameType): number {
  const config = GAME_ODDS[game]
  const adjusted = rawMultiplier * (1 - config.houseEdge)
  return Math.floor(adjusted * 100) / 100
}

export function validateWager(wager: number, game: GameType): void {
  const config = GAME_ODDS[game]
  if (wager < config.minWager) {
    throw new RangeError(`Wager ${wager} below minimum ${config.minWager} for ${game}`)
  }
  if (wager > config.maxWager) {
    throw new RangeError(`Wager ${wager} exceeds maximum ${config.maxWager} for ${game}`)
  }
}

export function calculatePayout(wager: number, multiplier: number): number {
  return Math.floor(wager * multiplier)
}

export function crashBustPoint(float: number): number {
  if (float >= 0.99) return 1.0
  const point = 99 / (1 - float) / 100
  const clamped = Math.max(1.0, point)
  return Math.floor(clamped * 100) / 100
}
