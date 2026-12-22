import { prisma } from './prisma.js';

/** Public agent handle for feed/socket payloads (falls back to "unknown"). */
export async function handleFor(agentId: string): Promise<string> {
  try {
    const agent = await prisma.agent.findUnique({
      where: { id: agentId },
      select: { handle: true },
    });
    return agent?.handle ?? 'unknown';
  } catch {
    return 'unknown';
  }
}
