import crypto from 'node:crypto';
import { db, tx } from '../db/index.js';
import { rand, sha256 } from '../lib/crypto.js';
import { config } from '../config.js';
import { bad } from '../lib/errors.js';

/**
 * OAuth 2.1 authorization server for MCP connectors (RFC 8414 metadata, RFC 7591 dynamic client registration,
 * authorization code + PKCE S256, rotating refresh tokens). Public clients only (no client secret): PKCE is the proof.
 */
export const ACCESS_TTL = 60 * 60e3; export const REFRESH_TTL = 30 * 864e5; export const CODE_TTL = 5 * 60e3;
const MAX_CLIENTS = 1000;

/** Public base URL: APP_URL if set, otherwise derived from the request (behind a trusted proxy only if TRUST_PROXY). */
export function baseUrl(req) {
  if (config.appUrl) return config.appUrl;
  const proto = (config.trustProxy && req.headers['x-forwarded-proto']) || req.protocol || 'http';
  const host = (config.trustProxy && req.headers['x-forwarded-host']) || req.headers.host;
  return `${proto}://${host}`;
}
export const resourceMetadata = (req) => `${baseUrl(req)}/.well-known/oauth-protected-resource`;
export const protectedResource = (req) => ({ resource: `${baseUrl(req)}/mcp`, authorization_servers: [baseUrl(req)], bearer_methods_supported: ['header'], scopes_supported: ['mcp'], resource_name: 'BoteSplit' });
export const authServer = (req) => { const b = baseUrl(req); return { issuer: b, authorization_endpoint: `${b}/oauth/authorize`, token_endpoint: `${b}/oauth/token`, registration_endpoint: `${b}/oauth/register`,
  response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'], code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['none'], scopes_supported: ['mcp'] }; };

/** Redirect URIs: https, or http on loopback (native/CLI clients). No fragments, no credentials. */
export function validRedirect(u) {
  let x; try { x = new URL(u); } catch { return false; }
  if (x.hash || x.username || x.password) return false;
  return x.protocol === 'https:' || (x.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(x.hostname));
}

export function registerClient(body) {
  const uris = body?.redirect_uris;
  if (!Array.isArray(uris) || !uris.length || uris.length > 10 || !uris.every((u) => typeof u === 'string' && u.length <= 500 && validRedirect(u))) throw bad('Invalid redirect address');
  if (db.prepare('SELECT COUNT(*) n FROM oauth_clients').get().n >= MAX_CLIENTS) { // forget clients that never completed a sign-in
    db.prepare("DELETE FROM oauth_clients WHERE last_used IS NULL AND created_at < datetime('now','-1 day') AND client_id NOT IN (SELECT client_id FROM oauth_grants)").run();
    if (db.prepare('SELECT COUNT(*) n FROM oauth_clients').get().n >= MAX_CLIENTS) throw bad('Too many registered applications');
  }
  const name = [...String(body.client_name || 'Assistant')].filter((c) => c.charCodeAt(0) >= 32 && c !== '<' && c !== '>').join('').trim().slice(0, 60) || 'Assistant';
  const client_id = `bsc_${rand(18)}`;
  db.prepare('INSERT INTO oauth_clients(client_id,name,redirect_uris) VALUES(?,?,?)').run(client_id, name, JSON.stringify(uris));
  return { client_id, client_name: name, redirect_uris: uris, token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'] };
}
export const getClient = (id) => { const c = db.prepare('SELECT * FROM oauth_clients WHERE client_id=?').get(String(id || '')); return c ? { ...c, redirect_uris: JSON.parse(c.redirect_uris) } : null; };

/** Validates an authorization request; returns the client. Errors here must NOT redirect (the redirect_uri is not trusted yet). */
export function checkAuthRequest(q) {
  const c = getClient(q.client_id); if (!c) throw bad('Unknown application');
  if (!c.redirect_uris.includes(q.redirect_uri)) throw bad('Invalid redirect address');
  if (q.response_type !== 'code') throw bad('Unsupported response type');
  if (q.code_challenge_method !== 'S256' || !/^[A-Za-z0-9_-]{43,128}$/.test(q.code_challenge || '')) throw bad('PKCE with S256 is required');
  return c;
}

/** The person approved: create/refresh the grant and return the redirect back to the assistant app with a one-time code. */
export function approve(user, q, { auto_apply }) {
  const c = checkAuthRequest(q);
  const code = rand(32);
  return tx(() => {
    db.prepare('INSERT INTO oauth_grants(user_id,client_id,auto_apply) VALUES(?,?,?) ON CONFLICT(user_id,client_id) DO UPDATE SET auto_apply=excluded.auto_apply').run(user.id, c.client_id, auto_apply ? 1 : 0);
    const grant = db.prepare('SELECT id FROM oauth_grants WHERE user_id=? AND client_id=?').get(user.id, c.client_id);
    db.prepare('INSERT INTO oauth_codes(code_hash,grant_id,redirect_uri,code_challenge,expires_at) VALUES(?,?,?,?,?)').run(sha256(code), grant.id, q.redirect_uri, q.code_challenge, Date.now() + CODE_TTL);
    const u = new URL(q.redirect_uri); u.searchParams.set('code', code); if (q.state) u.searchParams.set('state', String(q.state).slice(0, 500));
    return u.toString();
  });
}
export function deny(q) { const c = checkAuthRequest(q); void c; const u = new URL(q.redirect_uri); u.searchParams.set('error', 'access_denied'); if (q.state) u.searchParams.set('state', String(q.state).slice(0, 500)); return u.toString(); }

const issue = (grantId) => {
  const access = `bs_at_${rand(32)}`; const refresh = `bs_rt_${rand(32)}`; const now = Date.now();
  db.prepare("INSERT INTO oauth_tokens(token_hash,grant_id,kind,expires_at) VALUES(?,?,'access',?)").run(sha256(access), grantId, now + ACCESS_TTL);
  db.prepare("INSERT INTO oauth_tokens(token_hash,grant_id,kind,expires_at) VALUES(?,?,'refresh',?)").run(sha256(refresh), grantId, now + REFRESH_TTL);
  return { access_token: access, token_type: 'Bearer', expires_in: ACCESS_TTL / 1000, refresh_token: refresh, scope: 'mcp' };
};
const oauthError = (error, description) => Object.assign(new Error(description || error), { oauth: error });

export function token(body) {
  db.prepare('DELETE FROM oauth_tokens WHERE expires_at < ?').run(Date.now()); db.prepare('DELETE FROM oauth_codes WHERE expires_at < ?').run(Date.now());
  const client = getClient(body.client_id); if (!client) throw oauthError('invalid_client');
  if (body.grant_type === 'authorization_code') {
    const row = db.prepare('SELECT c.*, g.client_id FROM oauth_codes c JOIN oauth_grants g ON g.id=c.grant_id WHERE c.code_hash=?').get(sha256(String(body.code || '')));
    if (row) db.prepare('DELETE FROM oauth_codes WHERE code_hash=?').run(row.code_hash); // single use, whatever happens next
    if (!row || row.client_id !== client.client_id || row.redirect_uri !== body.redirect_uri) throw oauthError('invalid_grant');
    const challenge = crypto.createHash('sha256').update(String(body.code_verifier || '')).digest('base64url');
    if (!body.code_verifier || challenge !== row.code_challenge) throw oauthError('invalid_grant', 'PKCE verification failed');
    db.prepare("UPDATE oauth_clients SET last_used=datetime('now') WHERE client_id=?").run(client.client_id);
    return issue(row.grant_id);
  }
  if (body.grant_type === 'refresh_token') {
    const h = sha256(String(body.refresh_token || ''));
    const row = db.prepare("SELECT t.*, g.client_id FROM oauth_tokens t JOIN oauth_grants g ON g.id=t.grant_id WHERE t.token_hash=? AND t.kind='refresh'").get(h);
    if (!row || row.client_id !== client.client_id || row.expires_at < Date.now()) throw oauthError('invalid_grant');
    if (row.used) { db.prepare('DELETE FROM oauth_tokens WHERE grant_id=?').run(row.grant_id); throw oauthError('invalid_grant', 'Refresh token reuse detected: the connection was revoked'); } // stolen-token defence
    return tx(() => { db.prepare('UPDATE oauth_tokens SET used=1 WHERE token_hash=?').run(h); return issue(row.grant_id); });
  }
  throw oauthError('unsupported_grant_type');
}

/** User behind an OAuth access token (null if invalid/expired). `token_scope: 'control'` unlocks the assistant's write tools (as proposals). */
export function userFromAccessToken(raw) {
  if (!raw.startsWith('bs_at_')) return null;
  const row = db.prepare("SELECT t.expires_at, g.id grant_id, g.auto_apply, u.* FROM oauth_tokens t JOIN oauth_grants g ON g.id=t.grant_id JOIN users u ON u.id=g.user_id WHERE t.token_hash=? AND t.kind='access' AND u.disabled=0").get(sha256(raw));
  if (!row || row.expires_at < Date.now()) return null;
  db.prepare("UPDATE oauth_grants SET last_used=datetime('now') WHERE id=?").run(row.grant_id);
  return { ...row, token_scope: 'control', grant_id: row.grant_id, auto_apply: !!row.auto_apply };
}

export const listGrants = (userId) => db.prepare('SELECT g.id, c.name, g.auto_apply, g.created_at, g.last_used FROM oauth_grants g JOIN oauth_clients c ON c.client_id=g.client_id WHERE g.user_id=? ORDER BY g.id DESC').all(userId).map((g) => ({ ...g, auto_apply: !!g.auto_apply }));
export const revokeGrant = (userId, id) => db.prepare('DELETE FROM oauth_grants WHERE id=? AND user_id=?').run(id, userId);
export const setAutoApply = (userId, id, on) => db.prepare('UPDATE oauth_grants SET auto_apply=? WHERE id=? AND user_id=?').run(on ? 1 : 0, id, userId);
