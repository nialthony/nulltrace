// Fail-closed bypass guard: after the tunnel is up, any direct outbound
// connection that is not Nym bootstrap traffic is refused before DNS/TCP.
import net from 'node:net';
import dns from 'node:dns';
const log = [];
let armed = false;
export function armGuard() {
  if (armed) return; armed = true;
  const origConnect = net.Socket.prototype.connect;
  net.Socket.prototype.connect = function (...args) {
    const host = typeof args[0] === 'object' ? (args[0].host || args[0].hostname) : args[1];
    log.push({ type: 'blocked-connect', host: String(host || 'unknown'), at: new Date().toISOString() });
    throw new Error(`NULLTRACE guard: direct connection to ${host} refused. Route it through the mixnet.`);
  };
  const blockedLookup = (hostname, ...rest) => {
    log.push({ type: 'blocked-dns', host: hostname, at: new Date().toISOString() });
    const cb = rest[rest.length - 1];
    if (typeof cb === 'function') return cb(new Error(`NULLTRACE guard: DNS lookup for ${hostname} refused.`));
    throw new Error(`NULLTRACE guard: DNS lookup for ${hostname} refused.`);
  };
  dns.lookup = blockedLookup;
  if (dns.promises) dns.promises.lookup = async hostname => {
    log.push({ type: 'blocked-dns', host: hostname, at: new Date().toISOString() });
    throw new Error(`NULLTRACE guard: DNS lookup for ${hostname} refused.`);
  };
}
export function guardLog() { return [...log]; }
