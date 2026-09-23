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

  it('floats stay strictly within [0, 1) across many draws', () => {
    const server = generateServerSeed()
    for (let i = 0; i < 1000; i++) {
      const f = generateFloat(server, 'client', i)
      expect(f).toBeGreaterThanOrEqual(0)
      expect(f).toBeLessThan(1)
    }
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

describe('Odds Service - crashBustPoint (corrected 1% edge curve)', () => {
  // bust = max(1, 99 / (1 - float) / 100), floored to 2 decimals;
  // float >= 0.99 is the ~1% instant-bust edge (returns 1.00).

  it('instant-bust edge case: float >= 0.99 returns 1.00', () => {
    expect(crashBustPoint(0.99)).toBe(1.0)
    expect(crashBustPoint(0.995)).toBe(1.0)
  })

  it('low float produces a low bust point near 1.00 (not 99x)', () => {
    // 99 / (1 - 0.01) / 100 = 1.0
    expect(crashBustPoint(0.01)).toBeLessThanOrEqual(1.01)
    expect(crashBustPoint(0.0)).toBe(1.0)
  })

  it('bust point rises as float rises (monotonic within the playable range)', () => {
    expect(crashBustPoint(0.5)).toBeCloseTo(1.98, 2)   // 99/0.5/100
    expect(crashBustPoint(0.9)).toBeCloseTo(9.9, 1)    // 99/0.1/100
    expect(crashBustPoint(0.5)).toBeLessThan(crashBustPoint(0.9))
  })

  it('always returns a value >= 1.00, floored to 2 decimals', () => {
    for (let i = 0; i < 50; i++) {
      const f = Math.random()
      const bust = crashBustPoint(f)
      expect(bust).toBeGreaterThanOrEqual(1.0)
      expect(Number.isInteger(Math.round(bust * 100))).toBe(true)
    }
  })

  it('median bust point is roughly 2x for a uniform float (house ~1% edge)', () => {
    const busts: number[] = []
    for (let i = 0; i < 5000; i++) busts.push(crashBustPoint(Math.random()))
    busts.sort((a, b) => a - b)
    const median = busts[Math.floor(busts.length / 2)]!
    expect(median).toBeGreaterThan(1.5)
    expect(median).toBeLessThan(2.6)
  })
})
