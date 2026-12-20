// Must be imported BEFORE any module from src/: it prepares an isolated temporary database per test file.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'botesplit-test-'));
process.env.LOG_LEVEL = 'silent';

let n = 10;
export async function start() {
  const { buildApp } = await import('../src/app.js');
  return buildApp({ logger: false });
}
/** HTTP client with a cookie jar over app.inject (no network). Each client uses its own IP so rate limits are not shared. */
export function agent(app) {
  let cookie = ''; const ip = `10.0.0.${n++}`;
  const call = async (method, url, body, headers = {}) => {
    const r = await app.inject({ method, url, payload: body === undefined ? undefined : body, remoteAddress: ip, headers: { 'x-requested-with': 'botesplit', cookie, ...headers } });
    const sc = r.headers['set-cookie']; if (sc) cookie = String(sc).split(';')[0].endsWith('=') ? '' : String(sc).split(';')[0];
    let json = null; try { json = r.json(); } catch { /* no JSON */ }
    return { status: r.statusCode, body: json, headers: r.headers, text: r.body };
  };
  call.get = (u, h) => call('GET', u, undefined, h); call.post = (u, b, h) => call('POST', u, b ?? {}, h);
  call.put = (u, b) => call('PUT', u, b ?? {}); call.patch = (u, b) => call('PATCH', u, b ?? {}); call.del = (u, b) => call('DELETE', u, b ?? {});
  return call;
}
export const PW = 'una-clave-larga-y-unica-77';
export const uuid = () => crypto.randomUUID();
export const op = (type, extra) => ({ client_id: uuid(), type, ...extra });
export const expense = (o = {}) => ({ description: 'Cena', amount: 3000, from_pool: false, category: 'food', split_type: 'equal', date: '2026-12-01', notes: '', ...o });
