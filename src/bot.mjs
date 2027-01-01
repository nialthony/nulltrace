// NULLTRACE Telegram bot. Telegram itself is the chat surface; every
// request the agent makes on your behalf leaves through the Nym mixnet.
import { Bot } from 'grammy';
import { mixFetch } from '@nymproject/mix-fetch';
import { esc, mdToHtml, html } from './format.mjs';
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
  '<b>NULLTRACE</b>. Your agent. No trace.\n\n' +
  '/balance <code>&lt;address&gt;</code> — BNB balance via mixnet\n' +
  '/price — BNB price via mixnet\n' +
  '/block — latest BSC block via mixnet\n' +
  '/status — tunnel and guard status\n' +
  '/report — routing report from my own flow log\n' +
  '/wallet — agent testnet wallet and balance\n' +
  '/send <code>&lt;address&gt; &lt;amount&gt;</code> — send tBNB via mixnet\n' +
  '/ask <code>&lt;question&gt;</code> — LLM brain via mixnet', html));
bot.command('balance', async ctx => {
  const address = ctx.match.trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) return ctx.reply('Usage: /balance 0x...');
  await ctx.reply('Routing through the mixnet...');
  ctx.reply(`<b>${await balanceOf(address)} BNB</b>\n<code>${esc(address)}</code>\nFetched via Nym mixnet. No IP leaked to the RPC.`, html);
});
bot.command('price', async ctx => ctx.reply(`<b>BNB $${await bnbPrice()}</b>\nFetched via Nym mixnet.`, html));
bot.command('block', async ctx => ctx.reply(`<b>BSC block ${await blockNumber()}</b>\nFetched via Nym mixnet.`, html));
bot.command('status', ctx => {
  const s = status();
  ctx.reply(`<b>Tunnel:</b> ${s.ready ? 'up' : 'down'}\n<b>Direct IP:</b> <code>${esc(s.directIp)}</code>\n<b>Mixnet exit IP:</b> <code>${esc(s.mixnetIp)}</code>\n<b>Flows routed:</b> ${s.flows}\n<b>Direct connections refused:</b> ${s.blocked}`, html);
});
bot.command('report', ctx => ctx.reply(`<pre>${esc(report())}</pre>`, html));
bot.command('wallet', async ctx => {
  const account = agentWallet();
  if (!account) return ctx.reply('Agent wallet not configured. Set AGENT_PRIVATE_KEY.');
  ctx.reply(`<b>Agent wallet</b>\n<code>${account.address}</code>\n<b>Testnet balance:</b> ${await testnetBalance()} tBNB\nFetched via Nym mixnet.`, html);
});
bot.command('send', async ctx => {
  const [to, amount] = ctx.match.trim().split(/\s+/);
  if (!/^0x[0-9a-fA-F]{40}$/.test(to || '') || !amount) return ctx.reply('Usage: /send 0x... 0.001');
  await ctx.reply('Signing locally, broadcasting through the mixnet...');
  const hash = await sendTestnet(to, amount);
  ctx.reply(`<b>Sent ${esc(amount)} tBNB</b>\nTx: <code>${hash}</code>\n<a href="https://testnet.bscscan.com/tx/${hash}">View on BscScan</a>\nBroadcast via Nym mixnet. The RPC never saw my IP.`, html);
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
  ctx.reply(mdToHtml(await askLlm(prompt)), html);
});
