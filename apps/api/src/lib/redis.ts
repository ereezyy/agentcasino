import { Redis } from "ioredis";
import { env } from "../env.js";

/** Primary connection for commands. */
export const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
  lazyConnect: true,
});

/**
 * Dedicated pub/sub connections. Socket.io and game engines fan out
 * over these in later phases; a subscriber cannot issue normal commands.
 */
export const createRedisPub = () => new Redis(env.REDIS_URL, { lazyConnect: true });
export const createRedisSub = () => new Redis(env.REDIS_URL, { lazyConnect: true });
