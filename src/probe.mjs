import { setupMixTunnel, mixFetch } from '@nymproject/mix-fetch';
const t0 = Date.now();
await setupMixTunnel();
console.log('tunnel up in', Date.now()-t0, 'ms');
let t = Date.now();
const echo = await (await mixFetch('https://api.ipify.org?format=json')).json();
console.log('exit IP via mixnet:', echo.ip, Date.now()-t, 'ms');
t = Date.now();
const rpc = await (await mixFetch('https://bsc-dataseed.bnbchain.org', {
  method: 'POST', headers: {'content-type':'application/json'},
  body: JSON.stringify({jsonrpc:'2.0',id:1,method:'eth_blockNumber',params:[]})
})).json();
console.log('BSC block via mixnet:', parseInt(rpc.result,16), Date.now()-t, 'ms');
process.exit(0);
