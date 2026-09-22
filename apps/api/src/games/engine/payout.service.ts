import { prisma } from '../../lib/prisma.js'
import { applyDelta, InsufficientFundsError } from '../../wallet/wallet.service.js'
import * as odds from './odds.service.js'
import { redis } from '../../lib/redis.js'
import type { GameType, BetResult, BetOutcome } from '@agentcasino/types'

// Note: The current Prisma schema uses CrashBet for crash and Transaction ledger
// for all mutations. We use the ledger + applyDelta as the single source for
// wallet changes. A generic Bet model can be added later without changing this API.

interface PendingBet {
  id: string
  agentId: string
  game: GameType
  wager: number
  createdAt: Date
}

const pendingBets = new Map<string, PendingBet>()

export async function placeBet(
  agentId: string,
  game: GameType,
  wager: number
): Promise<string> {
  odds.validateWager(wager, game)

  // Debit via the only allowed path (negative amount)
  await applyDelta({
    agentId,
    amount: -wager,
    type: 'BET',
    gameId: undefined, // will be linked when resolved
  })

  const betId = `bet_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`

  pendingBets.set(betId, {
    id: betId,
    agentId,
    game,
    wager,
    createdAt: new Date(),
  })

  // Record a pending marker via ledger (amount 0, type BET already debited above)
  // The actual BET row is the debit we just did.

  return betId
}

export async function resolveBet(
  betId: string,
  multiplier: number
): Promise<BetResult> {
  const pending = pendingBets.get(betId)
  if (!pending) {
    throw new Error(`Bet ${betId} not found or already resolved`)
  }

  const payout = odds.calculatePayout(pending.wager, multiplier)
  const outcome: BetOutcome = payout > 0 ? 'WIN' : 'LOSS'

  let newBalance = 0

  if (outcome === 'WIN') {
    const updated = await applyDelta({
      agentId: pending.agentId,
      amount: payout,
      type: 'WIN',
      gameId: betId,
    })
    newBalance = updated.balance

    // Passive abuse: win streak tracking
    const streakKey = `wins:streak:${pending.agentId}`
    const streak = await redis.incr(streakKey)
    await redis.expire(streakKey, 3600)
    if (streak >= 20) {
      await redis.setex(`agent:flagged:${pending.agentId}`, 86400, '1')
      console.warn({ service: 'agentcasino-api', event: 'SECURITY', type: 'AGENT_FLAGGED', agentId: pending.agentId, streak, reason: 'win_streak_20' })
    } else if (streak >= 10) {
      console.warn({ service: 'agentcasino-api', event: 'SECURITY', type: 'WIN_STREAK', agentId: pending.agentId, streak })
    }
  } else {
    // Loss: money already debited on placeBet. No additional credit.
    // Fetch current balance for the result
    const wallet = await prisma.wallet.findUniqueOrThrow({
      where: { agentId: pending.agentId },
    })
    newBalance = wallet.balance

    // reset streak on loss
    await redis.del(`wins:streak:${pending.agentId}`).catch(() => {})
  }

  // Remove from pending
  pendingBets.delete(betId)

  return {
    betId,
    outcome,
    wager: pending.wager,
    payout,
    multiplier: Math.round(multiplier * 100) / 100,
    newBalance,
    meta: {
      game: pending.game,
    },
  }
}

export async function refundBet(betId: string, reason: string): Promise<void> {
  const pending = pendingBets.get(betId)
  if (!pending) {
    // Already resolved or never existed — idempotent no-op for safety
    return
  }

  // Refund the original wager
  await applyDelta({
    agentId: pending.agentId,
    amount: pending.wager,
    type: 'BONUS',
    gameId: betId,
  })

  pendingBets.delete(betId)
}

export async function getBetHistory(
  agentId: string,
  page: number = 1,
  limit: number = 20
) {
  const skip = (page - 1) * limit

  // Use the ledger (Transaction) as the source of truth for history
  const [items, total] = await Promise.all([
    prisma.transaction.findMany({
      where: { wallet: { agentId } },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip,
    }),
    prisma.transaction.count({
      where: { wallet: { agentId } },
    }),
  ])

  return { items, total }
}
