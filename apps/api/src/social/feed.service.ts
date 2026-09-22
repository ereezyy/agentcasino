import { redis } from '../lib/redis.js';
import type { FeedEvent, FeedEventType } from '@agentcasino/types';

let io: any = null;

export function setFeedIO(socketIO: any) {
  io = socketIO;
}

export async function emit(event: Omit<FeedEvent, 'timestamp'> & { type: FeedEventType }) {
  const fullEvent: FeedEvent = {
    ...event,
    timestamp: Date.now(),
  };

  // Store in Redis list (last 100)
  await redis.lpush('feed:global', JSON.stringify(fullEvent));
  await redis.ltrim('feed:global', 0, 99);

  // Broadcast
  if (io) {
    io.of('/casino/feed').emit('feed:event', fullEvent);
  }
}

export async function getRecent(limit = 20): Promise<FeedEvent[]> {
  const raw = await redis.lrange('feed:global', 0, limit - 1);
  return raw.map((r: string) => JSON.parse(r));
}
