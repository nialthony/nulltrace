// Per-user wallets: each Telegram user gets their own testnet wallet,
// private key encrypted at rest with AES-256-GCM under WALLET_SECRET.
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';

const FILE = process.env.USERS_FILE || 'users.json';
const load = () => existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
const save = d => writeFileSync(FILE, JSON.stringify(d, null, 2));
const key = () => {
  const secret = process.env.WALLET_SECRET;
  if (!secret) throw new Error('WALLET_SECRET not set');
  return scryptSync(secret, 'nulltrace-wallets', 32);
};
export function encryptKey(pk) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(pk, 'utf8'), c.final()]);
  return { iv: iv.toString('hex'), tag: c.getAuthTag().toString('hex'), data: enc.toString('hex') };
}
export function decryptKey({ iv, tag, data }) {
  const d = createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'hex'));
  d.setAuthTag(Buffer.from(tag, 'hex'));
  return Buffer.concat([d.update(Buffer.from(data, 'hex')), d.final()]).toString('utf8');
}
export function userWallet(userId) {
  const db = load();
  if (!db[userId]) {
    const pk = generatePrivateKey();
    db[userId] = { address: privateKeyToAccount(pk).address, enc: encryptKey(pk), created: new Date().toISOString() };
    save(db);
  }
  return { address: db[userId].address, account: () => privateKeyToAccount(decryptKey(db[userId].enc)) };
}
export const userCount = () => Object.keys(load()).length;

export function rotateWallet(userId) {
  const db = load();
  const pk = generatePrivateKey();
  db[userId] = { address: privateKeyToAccount(pk).address, enc: encryptKey(pk), created: new Date().toISOString() };
  save(db);
  return db[userId].address;
}

export function exportKey(userId) {
  const db = load();
  if (!db[userId]) throw new Error('No wallet yet');
  return decryptKey(db[userId].enc);
}

export function listWallets(userId) {
  const db = load();
  const u = db[userId];
  if (!u) return { wallets: [], active: 0 };
  if (!u.wallets) return { wallets: [u.address], active: 0 };
  return { wallets: u.wallets.map(w => w.address), active: u.active || 0 };
}
export function addWallet(userId) {
  userWallet(userId);
  const db = load();
  const pk = generatePrivateKey();
  db[userId].wallets.push({ address: privateKeyToAccount(pk).address, enc: encryptKey(pk), created: new Date().toISOString() });
  db[userId].active = db[userId].wallets.length - 1;
  save(db);
  return db[userId].wallets[db[userId].active].address;
}
export function switchWallet(userId, index) {
  const db = load();
  if (!db[userId]?.wallets?.[index]) throw new Error('No such wallet');
  db[userId].active = index;
  save(db);
  return db[userId].wallets[index].address;
}
