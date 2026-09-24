import { prisma } from '../lib/prisma.js';
import { BotAgent } from './bot.agent.js';
import { BOT_ROSTER, BOT_STARTING_BALANCE, BOT_REFILL_THRESHOLD, BOT_REFILL_AMOUNT } from './bot.config.js';
import { applyDelta } from '../wallet/wallet.service.js';
import { env } from '../env.js';

const bots: BotAgent[] = [];

export async function startBots() {
  if (!env.BOT_AGENTS_ENABLED) {
    console.log({ service: 'agentcasino-api', event: 'BOT', msg: 'Bots disabled' });
    return;
  }

  for (const config of BOT_ROSTER) {
    const bot = new BotAgent(config);
    bots.push(bot);
    bot.run().catch(e => console.error({ service: 'agentcasino-api', event: 'BOT', error: e.message }));
  }

  // register missing
  for (const config of BOT_ROSTER) {
    let agent = await prisma.agent.findUnique({ where: { handle: config.handle } });
    if (!agent) {
      agent = await prisma.agent.create({ data: { handle: config.handle, authOrigin: 'NATIVE', ...( { isBot: true } as any) } as any });
      await prisma.wallet.create({ data: { agentId: agent.id, balance: BOT_STARTING_BALANCE } });
    }
  }

  // periodic refill
  setInterval(async () => {
    for (const config of BOT_ROSTER) {
      const agent = await prisma.agent.findUnique({ where: { handle: config.handle }, include: { wallet: true } });
      if (agent?.wallet && agent.wallet.balance < BOT_REFILL_THRESHOLD) {
        await applyDelta({ agentId: agent.id, amount: BOT_REFILL_AMOUNT, type: 'BONUS' });
        console.log({ service: 'agentcasino-api', event: 'BOT', action: 'refilled', handle: config.handle });
      }
    }
  }, 5 * 60 * 1000);

  console.log({ service: 'agentcasino-api', event: 'BOT', msg: `${bots.length} bots started` });
}
