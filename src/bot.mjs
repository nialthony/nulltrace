// NULLTRACE Telegram bot. Telegram itself is the chat surface; every
// request the agent makes on your behalf leaves through the Nym mixnet.
import { Bot } from 'grammy';
import { mixFetch } from '@nymproject/mix-fetch';
import { startAgent, balanceOf, blockNumber, bnbPrice, report, status, agentWallet, testnetBalance, sendTestnet, askLlm } from './agent.mjs';

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) { console.error('Set TELEGRAM_BOT_TOKEN in .env'); process.exit(1); }
// Telegram polling itself goes through the mixnet too, so the guard
// stays fail-closed with zero clearnet exceptions.
const telegramFetch = (url, init = {}) => {
  const { signal, ...rest } = init;
  console.log('Telegram API via mixnet:', String(url).split('/').pop());
  return mixFetch(url, rest);
};
const bot = new Bot(token, { client: { fetch: telegramFetch } });

bot.command('start', ctx => ctx.reply(
  'NULLTRACE. Your agent. No trace.\n\n' +
  '/balance <address> — BNB balance, fetched via mixnet\n' +
  '/price — BNB price via mixnet\n' +
  '/block — latest BSC block via mixnet\n' +
  '/status — tunnel and guard status\n' +
  '/report — routing report, generated from my own flow log\n' +
  '/wallet — agent testnet wallet and balance\n' +
  '/send <address> <amount> — send tBNB, broadcast via mixnet\n' +
  '/ask <question> — ask the agent brain, LLM call via mixnet'));
bot.command('balance', async ctx => {
  const address = ctx.match.trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) return ctx.reply('Usage: /balance 0x...');
  await ctx.reply('Routing through the mixnet...');
  ctx.reply(`${await balanceOf(address)} BNB\nFetched via Nym mixnet. No IP leaked to the RPC.`);
});
bot.command('price', async ctx => ctx.reply(`BNB $${await bnbPrice()}\nFetched via Nym mixnet.`));
bot.command('block', async ctx => ctx.reply(`BSC block ${await blockNumber()}\nFetched via Nym mixnet.`));
bot.command('status', ctx => {
  const s = status();
  ctx.reply(`Tunnel: ${s.ready ? 'up' : 'down'}\nDirect IP: ${s.directIp}\nMixnet exit IP: ${s.mixnetIp}\nFlows routed: ${s.flows}\nDirect connections refused: ${s.blocked}`);
});
bot.command('report', ctx => ctx.reply(report()));
bot.command('wallet', async ctx => {
  const account = agentWallet();
  if (!account) return ctx.reply('Agent wallet not configured. Set AGENT_PRIVATE_KEY.');
  ctx.reply(`Agent wallet: ${account.address}\nTestnet balance: ${await testnetBalance()} tBNB\nFetched via Nym mixnet.`);
});
bot.command('send', async ctx => {
  const [to, amount] = ctx.match.trim().split(/\s+/);
  if (!/^0x[0-9a-fA-F]{40}$/.test(to || '') || !amount) return ctx.reply('Usage: /send 0x... 0.001');
  await ctx.reply('Signing locally, broadcasting through the mixnet...');
  const hash = await sendTestnet(to, amount);
  ctx.reply(`Sent ${amount} tBNB\nTx: ${hash}\nhttps://testnet.bscscan.com/tx/${hash}\nBroadcast via Nym mixnet. The RPC never saw my IP.`);
});

console.log('Starting mixnet tunnel (about 40s)...');
await startAgent();
console.log('Tunnel up. Guard armed. Bot starting.');
bot.catch(async err => {
  console.error('Bot error:', err.message);
  try { await err.ctx.reply(`That request failed through the mixnet: ${err.error?.message || err.message}`); } catch {}
});
bot.start({
  timeout: 10,
  onStart: me => console.log(`Bot @${me.username} polling via mixnet.`),
});

bot.command('ask', async ctx => {
  const prompt = ctx.match.trim();
  if (!prompt) return ctx.reply('Usage: /ask why is mixnet privacy stronger than a VPN?');
  await ctx.reply('Thinking through the mixnet...');
  ctx.reply(await askLlm(prompt));
});
