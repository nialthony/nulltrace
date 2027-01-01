// Latency benchmark: direct baseline BEFORE arming the guard, then the
// same flows through the mixnet, median of 3. Feeds the routing report.
import { startAgent, blockNumber, bnbPrice, opbnbBlock } from './agent.mjs';
const median = a => a.sort((x, y) => x - y)[1];
async function time3(fn) { const ts = []; for (let i = 0; i < 3; i++) { const t = Date.now(); await fn(); ts.push(Date.now() - t); } return median(ts); }
console.log('Direct baseline...');
const direct = await time3(() => fetch('https://bsc-dataseed.bnbchain.org', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"jsonrpc":"2.0","id":1,"method":"eth_blockNumber","params":[]}' }));
console.log('Starting tunnel...');
await startAgent();
console.log(JSON.stringify({
  directBlockMs: direct,
  mixnetBlockMs: await time3(blockNumber),
  mixnetPriceMs: await time3(bnbPrice),
  mixnetOpbnbMs: await time3(opbnbBlock),
}, null, 2));
