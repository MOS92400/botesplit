import { z, parse } from '../lib/validate.js';
import { requireUser } from '../services/auth.js';
import { audit } from '../services/audit.js';
import * as O from '../services/oauth.js';
import * as A from '../services/actions.js';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type, authorization, mcp-protocol-version' };
const PUBLIC_PATHS = /^\/(\.well-known\/oauth-|oauth\/(token|register))/; // no cookies involved there: safe to open to browser-based tools
const RL = (max) => ({ config: { rateLimit: { max, timeWindow: '1 minute' } } });

export default async function oauthRoutes(app) {
  app.addHook('onRequest', async (req, reply) => { if (PUBLIC_PATHS.test(req.url)) reply.headers(CORS); });
  for (const url of ['/oauth/token', '/oauth/register', '/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp', '/.well-known/oauth-authorization-server']) app.options(url, async (req, reply) => reply.code(204).send()); // CORS preflight
  app.get('/.well-known/oauth-protected-resource', async (req) => O.protectedResource(req));
  app.get('/.well-known/oauth-protected-resource/mcp', async (req) => O.protectedResource(req));
  app.get('/.well-known/oauth-authorization-server', async (req) => O.authServer(req));

  app.post('/oauth/register', { bodyLimit: 8 * 1024, ...RL(20) }, async (req, reply) => {
    try { return reply.code(201).send(O.registerClient(req.body)); } catch (e) { return reply.code(400).send({ error: 'invalid_client_metadata', error_description: e.message }); }
  });

  // The assistant app sends the person here. The consent screen is part of the SPA (needs the BoteSplit sign-in), so hand the request over to it.
  app.get('/oauth/authorize', { ...RL(60) }, async (req, reply) => {
    try { O.checkAuthRequest(req.query); } catch (e) { return reply.code(400).type('text/plain').send(`Invalid authorization request: ${e.message}`); } // never redirect to an unverified address
    const q = new URLSearchParams(Object.fromEntries(['client_id', 'redirect_uri', 'response_type', 'code_challenge', 'code_challenge_method', 'state'].filter((k) => req.query[k] !== undefined && req.query[k] !== null).map((k) => [k, String(req.query[k])])));
    return reply.redirect(`/#/oauth/consent?${q}`);
  });
  app.post('/oauth/token', { bodyLimit: 8 * 1024, ...RL(60) }, async (req, reply) => {
    try { return reply.header('cache-control', 'no-store').header('pragma', 'no-cache').send(O.token(req.body || {})); }
    catch (e) { if (!e.oauth) throw e; return reply.code(e.oauth === 'invalid_client' ? 401 : 400).send({ error: e.oauth, error_description: e.message }); }
  });

  // --- consent (signed-in person, cookie session + CSRF header) ---
  const authReq = z.object({ client_id: z.string().max(100), redirect_uri: z.string().max(500), response_type: z.string().max(20), code_challenge: z.string().max(200), code_challenge_method: z.string().max(10), state: z.string().max(500).optional() });
  app.get('/api/oauth/request', async (req) => { requireUser(req); const q = parse(authReq, req.query); const c = O.checkAuthRequest(q); return { name: c.name, host: new URL(q.redirect_uri).host }; });
  app.post('/api/oauth/consent', async (req) => {
    const u = requireUser(req); const b = parse(authReq.extend({ approve: z.boolean(), auto_apply: z.boolean().default(false) }), req.body);
    if (!b.approve) return { redirect: O.deny(b) };
    const redirect = O.approve(u, b, { auto_apply: b.auto_apply }); audit('oauth.grant', { req, user: u, detail: `${O.getClient(b.client_id).name}${b.auto_apply ? ' (auto-apply)' : ''}` }); return { redirect };
  });

  // --- connected apps ---
  app.get('/api/apps', async (req) => O.listGrants(requireUser(req).id));
  app.patch('/api/apps/:id', async (req) => { const u = requireUser(req); O.setAutoApply(u.id, Number(req.params.id), !!req.body?.auto_apply); audit('oauth.update', { req, user: u }); return { ok: true }; });
  app.delete('/api/apps/:id', async (req) => { const u = requireUser(req); O.revokeGrant(u.id, Number(req.params.id)); audit('oauth.revoke', { req, user: u }); return { ok: true }; });

  // --- changes proposed by assistants ---
  app.get('/api/actions', async (req) => A.listActions(requireUser(req).id));
  app.post('/api/actions/:id/confirm', async (req) => A.confirmAction(requireUser(req), Number(req.params.id)));
  app.delete('/api/actions/:id', async (req) => A.rejectAction(requireUser(req), Number(req.params.id)));
}
