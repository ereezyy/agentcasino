import { describe, it, expect } from 'vitest'
import {
  generateFloat,
  verifyResult,
  commitRound,
  generateServerSeed,
  hashSeed,
} from '../rng.service.js'
import { crashBustPoint } from '../odds.service.js'

describe('RNG Service (provably fair)', () => {
  it('produces deterministic floats for the same seeds + nonce', () => {
    const server = generateServerSeed()
    const client = 'test-client-seed'
    const nonce = 42

    const f1 = generateFloat(server, client, nonce)
    const f2 = generateFloat(server, client, nonce)

    expect(f1).toBe(f2)
    expect(f1).toBeGreaterThanOrEqual(0)
    expect(f1).toBeLessThan(1)
  })

  it('verifyResult returns true for its own output', () => {
    const server = generateServerSeed()
    const client = 'another-client'
    const nonce = 7

    const float = generateFloat(server, client, nonce)
    const ok = verifyResult(server, client, nonce, float)

    expect(ok).toBe(true)
  })

  it('different nonces produce different floats (extremely high probability)', () => {
    const server = generateServerSeed()
    const client = 'client'

    const f1 = generateFloat(server, client, 0)
    const f2 = generateFloat(server, client, 1)

    expect(f1).not.toBe(f2)
  })

  it('commitRound returns a valid hash + seeds', () => {
    const committed = commitRound()

    expect(committed.serverSeedHash).toHaveLength(64)
    expect(committed.serverSeed).toHaveLength(64)
    expect(committed.clientSeed.length).toBeGreaterThan(10)
    expect(committed.nonce).toBe(0)

    // Hash should match the seed
    expect(hashSeed(committed.serverSeed)).toBe(committed.serverSeedHash)
  })
})

describe('Odds Service - crashBustPoint', () => {
  it('crashBustPoint(0.99) returns 1.00 (house edge edge case)', () => {
    const bust = crashBustPoint(0.99)
    expect(bust).toBe(1.0)
  })

  it('crashBustPoint low float produces high bust point', () => {
    const bust = crashBustPoint(0.01)
    expect(bust).toBeGreaterThan(90)
    expect(bust).toBeLessThanOrEqual(100) // reasonable cap in practice
  })

  it('always returns value >= 1.00 and floored to 2 decimals', () => {
    for (let i = 0; i < 20; i++) {
      const f = Math.random() * 0.98
      const bust = crashBustPoint(f)
      expect(bust).toBeGreaterThanOrEqual(1.0)
      expect(Number.isInteger(bust * 100)).toBe(true)
    }
  })
})
