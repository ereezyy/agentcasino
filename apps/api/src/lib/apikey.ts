import { createHash, randomBytes } from "node:crypto";

const PREFIX = "agentcasino_sk_";

export interface GeneratedApiKey {
  /** Full plaintext key — returned to the agent exactly once, never stored. */
  plaintext: string;
  /** SHA-256 hash — what we persist and look up by. */
  keyHash: string;
  /** Human-readable prefix for display (e.g. in a key list). */
  keyPrefix: string;
}

/**
 * API keys are high-entropy random tokens, so a fast SHA-256 is the
 * correct primitive (unlike passwords, which need a slow KDF).
 */
export function hashApiKey(plaintext: string): string {
  return createHash("sha256").update(plaintext).digest("hex");
}

export function generateApiKey(): GeneratedApiKey {
  const secret = randomBytes(24).toString("base64url");
  const plaintext = `${PREFIX}${secret}`;
  return {
    plaintext,
    keyHash: hashApiKey(plaintext),
    keyPrefix: plaintext.slice(0, PREFIX.length + 6),
  };
}
