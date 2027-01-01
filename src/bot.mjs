// NULLTRACE Telegram bot. Telegram itself is the chat surface; every
// request the agent makes on your behalf leaves through the Nym mixnet.
import { Bot, InlineKeyboard } from 'grammy';
import { mixFetch } from '@nymproject/mix-fetch';
import { esc, mdToHtml, html } from './format.mjs';
import { userWallet, exportKey, listWallets, addWallet, switchWallet } from './users.mjs';
import { flows } from './agent.mjs';
import { startAgent, balanceOf, blockNumber, bnbPrice, report, reportHtml, status, agentWallet, testnetBalance, sendTestnet, askLlm, testnetBalanceOf, portfolio, allowances, tokenBalance, opbnbBlock, bypassSelfTest, swapQuote } from './agent.mjs';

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
  '<b>NULLTRACE</b>. Your agent. No trace.\n' +
  'Verified on BNB Chain: ERC-8004 agent #3536 (BSC testnet)\n\n' +
  '<b>Wallet</b>\n' +
  '/mywallet — your encrypted wallets\n' +
  '/portfolio — balances, privately\n' +
  '/send <code>&lt;address&gt; &lt;amount&gt;</code> — approval first\n' +
  '/revoke — who can spend your tokens\n\n' +
  '<b>Chain</b>\n' +
  '/balance <code>&lt;address&gt;</code> · /price · /block · /opbnb\n' +
  '/token <code>&lt;token&gt; &lt;holder&gt;</code> · /quote <code>&lt;token&gt; &lt;bnb&gt;</code>\n\n' +
  '<b>Privacy proof</b>\n' +
  '/leaktest · /speedtest · /privacy · /report · /status\n\n' +
  '<b>Agent</b>\n' +
  '/ask <code>&lt;question&gt;</code> — LLM brain via mixnet\n\n' +
  'Every request routes through the Nym mixnet. No IP leaked.',
  { ...html, reply_markup: new InlineKeyboard()
    .text('My wallet', 'menu:mywallet').text('Portfolio', 'menu:portfolio').row()
    .text('Leak test', 'menu:leaktest').text('Speed test', 'menu:speedtest') }));
bot.callbackQuery('menu:mywallet', async ctx => { await ctx.answerCallbackQuery(); await showWallet(ctx); });
bot.callbackQuery('menu:portfolio', async ctx => { await ctx.answerCallbackQuery(); ctx.reply('Send /portfolio to read your balances through the mixnet.'); });
bot.callbackQuery('menu:leaktest', async ctx => { await ctx.answerCallbackQuery(); ctx.reply('Send /leaktest to prove direct connections are refused.'); });
bot.callbackQuery('menu:speedtest', async ctx => { await ctx.answerCallbackQuery(); ctx.reply('Send /speedtest to measure what the privacy costs.'); });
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
bot.command('report', ctx => ctx.reply(reportHtml(esc), html));
bot.command('wallet', async ctx => {
  const account = agentWallet();
  if (!account) return ctx.reply('Agent wallet not configured. Set AGENT_PRIVATE_KEY.');
  ctx.reply(`<b>Agent wallet</b>\n<code>${account.address}</code>\n<b>Testnet balance:</b> ${await testnetBalance()} tBNB\nFetched via Nym mixnet.`, html);
});
const pendingSends = new Map();
bot.command('send', async ctx => {
  const [to, amount] = ctx.match.trim().split(/\s+/);
  if (!/^0x[0-9a-fA-F]{40}$/.test(to || '') || !amount) return ctx.reply('Usage: /send 0x... 0.001');
  const id = Math.random().toString(36).slice(2, 8);
  pendingSends.set(id, { to, amount, user: ctx.from.id });
  await ctx.reply(`<b>Approve this transfer?</b>\nSend <b>${esc(amount)} tBNB</b> to\n<code>${esc(to)}</code>\nNothing is broadcast until you approve.`,
    { ...html, reply_markup: new InlineKeyboard().text('Approve and send', `send:approve:${id}`).text('Cancel', `send:cancel:${id}`) });
});
bot.callbackQuery(/^send:(approve|cancel):(.+)$/, async ctx => {
  const [, action, id] = ctx.match;
  const p = pendingSends.get(id);
  pendingSends.delete(id);
  await ctx.answerCallbackQuery();
  if (!p || p.user !== ctx.from.id) return ctx.reply('That approval expired. Run /send again.');
  if (action === 'cancel') return ctx.reply('Cancelled. Nothing was broadcast.');
  await ctx.reply('Approved. Signing locally, broadcasting through the mixnet...');
  const hash = await sendTestnet(p.to, p.amount);
  ctx.reply(`<b>Sent ${esc(p.amount)} tBNB</b>\nTx: <code>${hash}</code>\n<a href="https://testnet.bscscan.com/tx/${hash}">View on BscScan</a>\nBroadcast via Nym mixnet. The RPC never saw my IP.`, html);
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

const walletKeyboard = new InlineKeyboard()
  .text('Balance', 'wallet:balance').text('Receive', 'wallet:receive').row()
  .text('Export key', 'wallet:export').text('New wallet', 'wallet:new').row().text('My wallets', 'wallet:list');
async function showWallet(ctx) {
  const w = userWallet(String(ctx.from.id));
  await ctx.reply(`<b>Your NULLTRACE wallet</b>\n<code>${w.address}</code>\nKey encrypted at rest, yours alone.`, { ...html, reply_markup: walletKeyboard });
}
bot.command('mywallet', showWallet);
bot.callbackQuery('wallet:balance', async ctx => {
  await ctx.answerCallbackQuery();
  const w = userWallet(String(ctx.from.id));
  ctx.reply(`<b>${await testnetBalanceOf(w.address)} tBNB</b>\n<code>${w.address}</code>\nFetched via Nym mixnet.`, html);
});
bot.callbackQuery('wallet:receive', async ctx => {
  await ctx.answerCallbackQuery();
  const w = userWallet(String(ctx.from.id));
  ctx.reply(`Send testnet BNB to:\n<code>${w.address}</code>`, html);
});
bot.callbackQuery('wallet:export', async ctx => {
  await ctx.answerCallbackQuery();
  await ctx.reply('<b>Export private key?</b>\nAnyone with this key controls the wallet. Only continue in a private chat you trust.',
    { ...html, reply_markup: new InlineKeyboard().text('Yes, show my key', 'wallet:export:confirm').text('Cancel', 'wallet:cancel') });
});
bot.callbackQuery('wallet:export:confirm', async ctx => {
  await ctx.answerCallbackQuery();
  const w = userWallet(String(ctx.from.id));
  ctx.reply(`<b>Private key</b>\n<tg-spoiler><code>${exportKey(String(ctx.from.id))}</code></tg-spoiler>\nTap to reveal. Delete this message after saving it.`, html);
});
bot.callbackQuery('wallet:new', async ctx => {
  await ctx.answerCallbackQuery();
  await ctx.reply('<b>Generate a new wallet?</b>\nYour current wallet stays in the database but the bot will use the new one.',
    { ...html, reply_markup: new InlineKeyboard().text('Yes, new wallet', 'wallet:new:confirm').text('Cancel', 'wallet:cancel') });
});
bot.callbackQuery('wallet:new:confirm', async ctx => {
  await ctx.answerCallbackQuery();
  const { rotateWallet } = await import('./users.mjs');
  rotateWallet(String(ctx.from.id));
  await showWallet(ctx);
});
bot.callbackQuery('wallet:cancel', ctx => ctx.answerCallbackQuery('Cancelled'));
bot.command('token', async ctx => {
  const [token, holder] = ctx.match.trim().split(/\s+/);
  if (!/^0x[0-9a-fA-F]{40}$/.test(token || '') || !/^0x[0-9a-fA-F]{40}$/.test(holder || ''))
    return ctx.reply('Usage: /token <token address> <holder address>');
  await ctx.reply('Routing through the mixnet...');
  const t = await tokenBalance(token, holder);
  ctx.reply(`<b>${t.amount} ${esc(t.symbol)}</b>\nFetched via Nym mixnet.`, html);
});
bot.command('opbnb', async ctx => ctx.reply(`<b>opBNB block ${await opbnbBlock()}</b>\nFetched via Nym mixnet.`, html));
bot.command('guardtest', async ctx => {
  await ctx.reply('Attempting direct connections. The guard must refuse every one...');
  const r = await bypassSelfTest();
  ctx.reply('<b>Bypass self-test</b>\n' + r.map(a => `${a.blocked ? 'Refused' : 'LEAKED'}: ${esc(a.name)}`).join('\n'), html);
});

bot.command('quote', async ctx => {
  const [token, amount] = ctx.match.trim().split(/\s+/);
  if (!/^0x[0-9a-fA-F]{40}$/.test(token || '') || !amount) return ctx.reply('Usage: /quote <token address> 0.1');
  await ctx.reply('Routing through the mixnet...');
  ctx.reply(`<b>${esc(amount)} BNB ≈ ${await swapQuote(token, parseFloat(amount))} tokens</b>\nPancakeSwap quote via Nym mixnet.`, html);
});

bot.command('privacy', ctx => {
  const lines = flows.slice(-15).map(f => `• <b>${esc(f.name)}</b> → <code>${esc(f.target)}</code> via ${esc(f.route)} · ${f.ms} ms`);
  ctx.reply('<b>Privacy log</b>\nEvery request I made, and its route.\n\n' + (lines.join('\n') || '• none yet'), html);
});

bot.command('leaktest', async ctx => {
  await ctx.reply('Leak test: attempting direct connections, the guard must refuse every one...');
  const r = await bypassSelfTest();
  const s = status();
  ctx.reply('<b>Leak test</b>\n' + r.map(a => `${a.blocked ? 'Refused' : 'LEAKED'}: ${esc(a.name)}`).join('\n') +
    `\n\nDirect IP: <code>${esc(s.directIp)}</code>\nMixnet exit: <code>${esc(s.mixnetIp)}</code>\nDestinations only ever see the exit.`, html);
});
bot.command('speedtest', async ctx => {
  await ctx.reply('Speed test through the mixnet, three warm runs each...');
  const median = a => a.sort((x, y) => x - y)[1];
  async function time3(fn) { const ts = []; for (let i = 0; i < 3; i++) { const t = Date.now(); await fn(); ts.push(Date.now() - t); } return median(ts); }
  const block = await time3(blockNumber);
  const price = await time3(bnbPrice);
  const op = await time3(opbnbBlock);
  ctx.reply(`<b>Speed test</b> (median of 3, warm tunnel)\nBSC block: ${block} ms\nBNB price: ${price} ms\nopBNB block: ${op} ms\nThat is what the privacy costs.`, html);
});

bot.command('portfolio', async ctx => {
  const w = userWallet(String(ctx.from.id));
  await ctx.reply('Reading your portfolio through the mixnet...');
  const p = await portfolio(w.address);
  ctx.reply(`<b>Portfolio</b>\n<code>${w.address}</code>\nBNB: ${p.bnb.toFixed(6)} (about $${p.usd.toFixed(2)} at $${p.price})` +
    (p.tokens.length ? '\n' + p.tokens.join('\n') : '\nNo major BEP-20 balances found.') +
    '\nEvery read via Nym mixnet.', html);
});
bot.command('revoke', async ctx => {
  const w = userWallet(String(ctx.from.id));
  await ctx.reply('Checking token approvals through the mixnet...');
  const list = await allowances(w.address);
  ctx.reply(list.length
    ? '<b>Active approvals</b>\n' + list.map(a => `${a.sym} to ${a.name}: ${a.amount}`).join('\n') + '\nRevoke from your wallet app, or ask and I will draft the transaction.'
    : '<b>No active approvals</b>\nNone of the major spenders can move your USDT, USDC, WBNB or CAKE. Checked via Nym mixnet.', html);
});

bot.callbackQuery('wallet:list', async ctx => {
  await ctx.answerCallbackQuery();
  const { wallets, active } = listWallets(String(ctx.from.id));
  const kb = new InlineKeyboard();
  wallets.forEach((a, i) => kb.text(`${i === active ? 'Active: ' : ''}Wallet ${i + 1} ${a.slice(0, 6)}...${a.slice(-4)}`, `wallet:switch:${i}`).row());
  kb.text('Add wallet', 'wallet:add');
  ctx.reply(`<b>Your wallets</b> (${wallets.length})\nTap to switch the active one.`, { ...html, reply_markup: kb });
});
bot.callbackQuery(/^wallet:switch:(\d+)$/, async ctx => {
  await ctx.answerCallbackQuery('Switched');
  switchWallet(String(ctx.from.id), Number(ctx.match[1]));
  await showWallet(ctx);
});
bot.callbackQuery('wallet:add', async ctx => {
  await ctx.answerCallbackQuery();
  addWallet(String(ctx.from.id));
  await showWallet(ctx);
});
