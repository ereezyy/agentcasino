import crypto from 'crypto'

export function generateServerSeed(): string {
  return crypto.randomBytes(32).toString('hex')
}

export function hashSeed(seed: string): string {
  return crypto.createHash('sha256').update(seed).digest('hex')
}

export function generateClientSeed(): string {
  return crypto.randomBytes(16).toString('hex')
}

/**
 * HMAC-SHA256(serverSeed, `${clientSeed}:${nonce}`)
 * Take first 8 hex chars, parseInt, divide by 0xFFFFFFFF → float in [0, 1)
 */
export function generateFloat(
  serverSeed: string,
  clientSeed: string,
  nonce: number
): number {
  const hmac = crypto.createHmac('sha256', serverSeed)
  hmac.update(`${clientSeed}:${nonce}`)
  const hash = hmac.digest('hex')

  // Take first 8 characters (32 bits)
  const int = parseInt(hash.substring(0, 8), 16)
  let float = int / 0xffffffff

  // Clamp to avoid exactly 0 or 1 in practice
  if (float >= 1) float = 0.99999999
  if (float <= 0) float = 0.00000001

  return float
}

export function generateFloats(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  count: number
): number[] {
  const floats: number[] = []
  for (let i = 0; i < count; i++) {
    floats.push(generateFloat(serverSeed, clientSeed, nonce + i))
  }
  return floats
}

export function verifyResult(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  expectedFloat: number
): boolean {
  const computed = generateFloat(serverSeed, clientSeed, nonce)
  // Use small epsilon for floating point comparison
  return Math.abs(computed - expectedFloat) < 1e-9
}

export function commitRound(clientSeed?: string): {
  serverSeedHash: string
  clientSeed: string
  nonce: number
} {
  const serverSeed = generateServerSeed()
  const cSeed = clientSeed || generateClientSeed()
  const nonce = 0
  const serverSeedHash = hashSeed(serverSeed)

  // Do not reveal serverSeed until after round (per audit for provably fair)
  return {
    serverSeedHash,
    clientSeed: cSeed,
    nonce,
  }
}

export function revealRound(
  serverSeed: string,
  clientSeed: string,
  nonce: number
): import('@agentcasino/types').RoundSeed {
  return {
    serverSeed,
    serverSeedHash: hashSeed(serverSeed),
    clientSeed,
    nonce,
  }
}
