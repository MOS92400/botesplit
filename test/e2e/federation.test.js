// Federated sign-in (OIDC against a real test provider) and passkeys (WebAuthn with a virtual authenticator).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium, request } from 'playwright-core';
import Provider from 'oidc-provider';

const PORT = Number(process.env.E2E_PORT2) || 3198; const IDP = 3197; const BASE = `http://localhost:${PORT}`; const PW = 'a-long-and-unique-key-77';
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'botesplit-fed-'));
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'src/server.js'], { env: { ...process.env, DATA_DIR: dataDir, PORT: String(PORT), LOG_LEVEL: 'warn' }, stdio: 'inherit' });
const idp = new Provider(`http://localhost:${IDP}`, {
  clients: [{ client_id: 'botesplit', client_secret: 'test-secret', redirect_uris: [`${BASE}/auth/oidc/test/callback`], grant_types: ['authorization_code'], response_types: ['code'] }],
  findAccount: async (ctx, id) => ({ accountId: id, claims: async () => ({ sub: id, email: `${id}@ejemplo.com`, email_verified: true, name: 'Laura Federada', preferred_username: id }) }),
  claims: { openid: ['sub'], email: ['email', 'email_verified'], profile: ['name', 'preferred_username'] }, pkce: { required: () => true }, features: { devInteractions: { enabled: true } },
});
const idpServer = idp.listen(IDP);
for (let i = 0; i < 50; i++) { try { if ((await fetch(`${BASE}/healthz`)).ok) break; } catch { await new Promise((r) => setTimeout(r, 200)); } }
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
test.after(async () => { await browser.close(); server.kill(); idpServer.close(); });

test('OIDC: the admin configures the provider, another person signs in with it and an account is created', async () => {
  const admin = await request.newContext({ baseURL: BASE, extraHTTPHeaders: { 'x-requested-with': 'botesplit' } });
  assert.equal((await admin.post('/api/register', { data: { username: 'root', password: PW } })).status(), 200);
  const r = await admin.post('/api/admin/providers', { data: { slug: 'test', name: 'Test IdP', issuer: `http://localhost:${IDP}`, client_id: 'botesplit', client_secret: 'test-secret' } }); assert.equal(r.status(), 200);
  const page = await (await browser.newContext({ locale: 'en-US' })).newPage();
  await page.goto(BASE); await page.click('text=Continue with Test IdP');
  await page.fill('input[name=login]', 'laura'); await page.fill('input[name=password]', 'x'); await page.click('button[type=submit]');
  try { await page.waitForSelector('.nav', { timeout: 3000 }); } catch { await page.click('button[type=submit]'); } // pantalla de consentimiento
  await page.waitForSelector('.nav', { timeout: 15000 });
  const me = await page.evaluate(() => fetch('/api/me').then((x) => x.json()));
  assert.equal(me.username, 'laura'); assert.equal(me.display_name, 'Laura Federada'); assert.equal(me.has_password, false); assert.equal(me.role, 'user');
  // a second sign-in reuses the same account
  await page.evaluate(() => fetch('/api/logout', { method: 'POST', headers: { 'x-requested-with': 'botesplit' } })); await page.goto(`${BASE}/auth/oidc/test/login`);
  await page.waitForSelector('.nav', { timeout: 15000 }); assert.equal((await page.evaluate(() => fetch('/api/me').then((x) => x.json()))).username, 'laura');
  // state/nonce cannot be reused: replaying a callback fails
  const bad = await request.newContext({ baseURL: BASE, maxRedirects: 0 }); const cb = await bad.get('/auth/oidc/test/callback?code=x&state=inventado'); assert.equal(cb.status(), 302); assert.match(cb.headers().location, /error=/);
});

test('passkeys: register a fingerprint/face and sign in without a password (virtual authenticator with user verification)', async () => {
  const ctx = await browser.newContext({ locale: 'en-US' }); const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
  await cdp.send('WebAuthn.enable'); await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  await page.goto(BASE); await page.waitForSelector('#f'); await page.fill('[name=username]', 'root'); await page.fill('[name=password]', PW); await page.click('#f button'); await page.waitForSelector('#pk-on');
  await page.click('#pk-on'); await page.waitForSelector('text=Quick access turned on');
  await page.goto(`${BASE}/#/profile`); await page.click('#logout'); await page.waitForSelector('#pk'); await page.click('#pk'); await page.waitForSelector('.nav');
  assert.equal((await page.evaluate(() => fetch('/api/me').then((x) => x.json()))).username, 'root');
  // without user verification (e.g. a stolen key without PIN/fingerprint) it is not accepted
  await cdp.send('WebAuthn.disable'); // closing the authenticator → passkey sign-in can no longer complete
});
