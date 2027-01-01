import { test } from 'node:test';
import assert from 'node:assert';
process.env.WALLET_SECRET = 'test-secret';
process.env.USERS_FILE = '/tmp/nulltrace-test-users.json';
import { writeFileSync } from 'node:fs';
writeFileSync(process.env.USERS_FILE, '{}');
const { encryptKey, decryptKey, userWallet, userCount } = await import('../src/users.mjs');
const { mdToHtml, esc } = await import('../src/format.mjs');
const { routingReport, routingReportHtml } = await import('../src/report.mjs');

test('wallet key encrypts and decrypts', () => {
  const pk = '0x' + 'ab'.repeat(32);
  assert.equal(decryptKey(encryptKey(pk)), pk);
});
test('per-user wallets are distinct and stable', () => {
  const a = userWallet('111'), b = userWallet('222');
  assert.notEqual(a.address, b.address);
  assert.equal(userWallet('111').address, a.address);
  assert.equal(a.account().address, a.address);
  assert.equal(userCount(), 2);
});
test('markdown converts to telegram html', () => {
  assert.equal(mdToHtml('**bold** <x>'), '<b>bold</b> &lt;x&gt;');
  assert.equal(esc('<a>&'), '&lt;a&gt;&amp;');
});
test('routing report has four sections', () => {
  const r = routingReport({ flows: [{ name: 'rpc', target: 'x', route: 'nym-mixnet', ms: 5 }], directIp: '1.2.3.4', mixnetIp: '5.6.7.8', blocked: [] });
  for (const s of ['Outbound flows', 'Source IP', 'Bypass check', 'Latency']) assert.ok(r.includes(s), s);
  const h = routingReportHtml({ flows: [], directIp: '1', mixnetIp: '2', blocked: [] }, esc);
  assert.ok(h.includes('<b>NULLTRACE Routing Report</b>'));
});
