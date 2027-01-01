// Register NULLTRACE in the ERC-8004 identity registry on BSC testnet,
// signed locally by the agent wallet, broadcast through the mixnet.
import { encodeFunctionData } from 'viem';
import { startAgent, agentWallet, rpcTestnet } from './agent.mjs';
import { mixFetch } from '@nymproject/mix-fetch';

const REGISTRY = '0x8004A818BFB912233c491871b3d84c89A494BD9e';
const card = {
  type: 'https://eips.ethereum.org/EIPS/eip-8004#registration-v1',
  name: 'NULLTRACE',
  description: 'Private Telegram AI agent for BNB Chain. Every request routed through the Nym mixnet. Your agent. No trace.',
  image: 'https://raw.githubusercontent.com/nialthony/nulltrace/main/brand/icon-dark-512.png',
  endpoints: [{ name: 'telegram', endpoint: 'https://t.me/nulltrace_agent_bot' },
              { name: 'web', endpoint: 'https://nialthony.github.io/nulltrace/' }],
  registrations: [],
};
const uri = 'data:application/json;base64,' + Buffer.from(JSON.stringify(card)).toString('base64');
const data = encodeFunctionData({
  abi: [{ name: 'register', type: 'function', stateMutability: 'nonpayable',
          inputs: [{ name: 'agentURI', type: 'string' }], outputs: [{ name: 'agentId', type: 'uint256' }] }],
  functionName: 'register', args: [uri],
});
await startAgent();
const account = agentWallet();
if (!account) { console.error('AGENT_PRIVATE_KEY not set'); process.exit(1); }
const nonce = parseInt(await rpcTestnet('eth_getTransactionCount', [account.address, 'latest']), 16);
const gasPrice = BigInt(await rpcTestnet('eth_gasPrice'));
const signed = await account.signTransaction({
  to: REGISTRY, data, nonce, gasPrice, gas: 1200000n, chainId: 97, type: 'legacy',
});
const hash = await rpcTestnet('eth_sendRawTransaction', [signed]);
console.log('ERC-8004 registration broadcast via mixnet:', hash);
console.log('https://testnet.bscscan.com/tx/' + hash);
process.exit(0);
