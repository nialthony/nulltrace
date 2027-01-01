// One-shot diagnostic for the testnet /send decode failure.
// Run on the VPS from the repo root:
//   node --env-file=.env src/diagnose-send.mjs
// Local-only sanity check (no tunnel, throwaway key if none set):
//   node src/diagnose-send.mjs --local-only
//
// What it proves, in one run:
//   1. The locally signed legacy tx parses and recovers to the agent
//      wallet, so the signing format itself is valid.
//   2. The full RPC response (not just the error message) from two
//      different BSC testnet endpoints for the SAME signed tx, both
//      broadcast through the mixnet.
//   3. A control call with deliberately invalid hex, so the endpoint's
//      decode-error wording can be compared against the real attempt.
// The private key is never printed.
import { parseEther, parseTransaction, recoverTransactionAddress, keccak256 } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { agentWallet } from './agent.mjs';

const ENDPOINTS = [
  'https://bsc-testnet-rpc.publicnode.com',
  'https://data-seed-prebsc-1-s1.bnbchain.org:8545',
];
const TO = '0x000000000000000000000000000000000000dEaD';

async function signAndVerify(account, nonce, gasPrice) {
  const signed = await account.signTransaction({
    chainId: 97, type: 'legacy', to: TO, value: parseEther('0.0001'),
    nonce, gasPrice, gas: 21000n,
  });
  const parsed = parseTransaction(signed);
  const recovered = await recoverTransactionAddress({ serializedTransaction: signed });
  console.log('wallet        :', account.address);
  console.log('signed length :', signed.length, 'chars');
  console.log('tx hash       :', keccak256(signed));
  console.log('parsed type   :', parsed.type, 'chainId', parsed.chainId, 'v', String(parsed.v));
  console.log('recovered     :', recovered);
  console.log('self-verify   :', recovered.toLowerCase() === account.address.toLowerCase() ? 'OK' : 'MISMATCH');
  return signed;
}

if (process.argv.includes('--local-only')) {
  const account = agentWallet() ?? privateKeyToAccount(generatePrivateKey());
  await signAndVerify(account, 0, 1000000000n);
  console.log('Local-only done. No tunnel, nothing broadcast.');
  process.exit(0);
}

const account = agentWallet();
if (!account) { console.error('AGENT_PRIVATE_KEY not set. Run with --env-file=.env'); process.exit(1); }

const { setupMixTunnel, mixFetch } = await import('@nymproject/mix-fetch');
console.log('Starting mixnet tunnel (about 40s)...');
await setupMixTunnel();

async function rpcRaw(url, method, params) {
  const res = await mixFetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const text = await res.text();
  console.log(`\n${method} -> ${url}`);
  console.log('HTTP', res.status, text);
  try { return JSON.parse(text); } catch { return null; }
}

const nonceJson = await rpcRaw(ENDPOINTS[0], 'eth_getTransactionCount', [account.address, 'pending']);
const gasJson = await rpcRaw(ENDPOINTS[0], 'eth_gasPrice', []);
const nonce = parseInt(nonceJson.result, 16);
const gasPrice = BigInt(gasJson.result);
console.log('\nnonce:', nonce, 'gasPrice:', gasPrice.toString());

const signed = await signAndVerify(account, nonce, gasPrice);

// Control: deliberately invalid raw tx, to see the decode-error wording.
await rpcRaw(ENDPOINTS[0], 'eth_sendRawTransaction', ['0x1234']);

// Real attempt, same signed tx, both endpoints.
for (const url of ENDPOINTS) {
  const out = await rpcRaw(url, 'eth_sendRawTransaction', [signed]);
  if (out?.result) { console.log('\nSUCCESS, tx hash:', out.result); break; }
}
console.log('\nDone. Paste the whole output back, it contains no secrets.');
