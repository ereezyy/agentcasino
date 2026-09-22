import pino from 'pino';
import { env } from '../env.js';

export const logger = pino({
  level: env.NODE_ENV === 'production' ? 'info' : 'debug',
  base: { service: 'agentcasino-api' },
  transport: env.NODE_ENV === 'development' ? { target: 'pino-pretty' } : undefined,
});

export function logAuth(event: string, data: any) { logger.info({ event: 'AUTH', ...data }, event); }
export function logGame(event: string, data: any) { logger.info({ event: 'GAME', ...data }, event); }
export function logWallet(event: string, data: any) { logger.info({ event: 'WALLET', ...data }, event); }
export function logSecurity(event: string, data: any) { logger.warn({ event: 'SECURITY', ...data }, event); }
export function logBot(event: string, data: any) { logger.info({ event: 'BOT', ...data }, event); }
export function logSolana(event: string, data: any) { logger.info({ event: 'SOLANA', ...data }, event); }
