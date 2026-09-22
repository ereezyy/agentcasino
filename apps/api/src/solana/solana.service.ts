import crypto from 'crypto';
import { PublicKey } from '@solana/web3.js';
import nacl from 'tweetnacl';
import bs58 from 'bs58';
import { prisma } from '../lib/prisma.js';
import { redis } from '../lib/redis.js';

const CHALLENGE_TTL = 300; // 5 minutes

export function generateChallenge(agentId: string): string {
  const nonce = crypto.randomUUID();
  const timestamp = Date.now();
  const challenge = `AgentCasino wallet verification\nAgent: ${agentId}\nNonce: ${nonce}\nTimestamp: ${timestamp}`;
  // cache in Redis single use
  redis.setex(`solana:challenge:${agentId}`, CHALLENGE_TTL, challenge).catch(() => {});
  return challenge;
}

export async function verifyAndLink(agentId: string, publicKey: string, signature: string): Promise<void> {
  const challenge = await redis.get(`solana:challenge:${agentId}`);
  if (!challenge) {
    throw new Error('Challenge expired or not found. Request a new one.');
  }

  // validate public key
  let pubKey: PublicKey;
  try {
    pubKey = new PublicKey(publicKey);
  } catch {
    throw new Error('Invalid public key');
  }

  // verify signature
  try {
    const msgBytes = new TextEncoder().encode(challenge);
    const sigBytes = bs58.decode(signature);
    const pubKeyBytes = pubKey.toBytes();
    const valid = nacl.sign.detached.verify(msgBytes, sigBytes, pubKeyBytes);
    if (!valid) {
      throw new Error('Signature verification failed');
    }
  } catch (e) {
    throw new Error('Signature verification failed');
  }

  // check not linked to another agent
  const existing = await prisma.agent.findFirst({
    where: { solanaPublicKey: publicKey },
    select: { id: true },
  });
  if (existing && existing.id !== agentId) {
    throw new Error('Wallet already linked to another agent');
  }

  // link
  await prisma.agent.update({
    where: { id: agentId },
    data: { solanaPublicKey: publicKey },
  });

  // delete single-use challenge
  await redis.del(`solana:challenge:${agentId}`).catch(() => {});

  console.log(`[Solana] Linked ${publicKey} to agent ${agentId}`);
}

export async function unlinkWallet(agentId: string): Promise<void> {
  await prisma.agent.update({
    where: { id: agentId },
    data: { solanaPublicKey: null },
  });
}

export async function getSolanaPublicKey(agentId: string): Promise<string | null> {
  const agent = await prisma.agent.findUnique({
    where: { id: agentId },
    select: { solanaPublicKey: true },
  });
  return agent?.solanaPublicKey || null;
}
