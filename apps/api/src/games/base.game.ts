import type { GameType, BetResult } from '@agentcasino/types'
import * as odds from './engine/odds.service.js'
import { placeBet as placeBetPayout, resolveBet as resolveBetPayout } from './engine/payout.service.js'

export interface GameConfig {
  gameType: GameType
  roomId?: string
}

export interface BaseGame {
  config: GameConfig

  // Called before any bet is placed — validates state
  canAcceptBet(agentId: string, wager: number): Promise<void>

  // Places bet via payoutService.placeBet — returns betId
  placeBet(agentId: string, wager: number): Promise<string>

  // Resolves outcome — calls payoutService.resolveBet internally
  resolve(betId: string, ...args: unknown[]): Promise<BetResult>

  // Returns current game state for WebSocket broadcasts
  getState(): Record<string, unknown>
}

export abstract class AbstractGame implements BaseGame {
  constructor(public readonly config: GameConfig) {}

  async canAcceptBet(agentId: string, wager: number): Promise<void> {
    if (wager <= 0) {
      throw new RangeError('Wager must be positive')
    }
    odds.validateWager(wager, this.config.gameType)
    // Game-specific engines can add more checks (e.g. round state)
  }

  async placeBet(agentId: string, wager: number): Promise<string> {
    await this.canAcceptBet(agentId, wager)
    return placeBetPayout(agentId, this.config.gameType, wager)
  }

  abstract resolve(betId: string, ...args: unknown[]): Promise<BetResult>

  abstract getState(): Record<string, unknown>
}
