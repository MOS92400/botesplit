import { db } from '../db/index.js';
import { bad, notFound } from '../lib/errors.js';
import { parse } from '../lib/validate.js';
import { audit } from './audit.js';
import { notify } from './notify.js';
import * as L from './ledger.js';
import * as C from './communities.js';
import { loadGroup, myMember, memberIn } from './groups.js';
import { createGroup, groupInput } from './group-create.js';

/**
 * Changes proposed by an AI assistant (MCP). They are NEVER applied silently by default: they wait here until the person
 * confirms them in the app. A grant with `auto_apply` (chosen by the person when connecting, revocable any time) applies them at once.
 * Every kind is validated when proposed (so the assistant gets an immediate, useful error) and again when applied.
 */
const KINDS = {
  'expense.create': { check: (u, a) => { const g = loadGroup(a.group_id); myMember(g.id, u); L.prepareExpense(g, a.payload); }, run: (u, a) => L.createExpense(u, a.group_id, a.payload) },
  'settlement.create': { check: (u, a) => { const g = loadGroup(a.group_id); myMember(g.id, u); const x = parse(L.settlementSchema, a.payload); L.paymentParts(x); memberIn(g.id, x.from_member); memberIn(g.id, x.to_member); }, run: (u, a) => L.createSettlement(u, a.group_id, a.payload) },
  'csettlement.create': { check: (u, a) => { const c = C.loadCommunity(a.community_id); C.myPerson(c.id, u); parse(C.cSettlementSchema, a.payload); }, run: (u, a) => C.createCommunitySettlement(u, a.community_id, a.payload) },
  'group.create': { check: (u, a) => { parse(groupInput(u), a.payload); if (a.payload.community_id) C.myPerson(a.payload.community_id, u); }, run: (u, a) => createGroup(u, a.payload) },
  'community.create': { check: (u, a) => { parse(C.communitySchema, a.payload); }, run: (u, a) => C.createCommunity(u, a.payload) },
};

/** @param ctx { grant_id, auto_apply } of the OAuth connection that proposes it */
export function propose(user, ctx, kind, args, summary) {
  const k = KINDS[kind]; if (!k) throw bad('Unknown operation');
  k.check(user, args);
  if (ctx.auto_apply) {
    const result = k.run(user, args); audit('assistant.apply', { user, detail: `${kind}: ${summary}`.slice(0, 200) });
    return { status: 'applied', result };
  }
  if (db.prepare('SELECT COUNT(*) n FROM pending_actions WHERE user_id=?').get(user.id).n >= 50) throw bad('Too many pending drafts: review the existing ones first');
  const id = Number(db.prepare('INSERT INTO pending_actions(user_id,grant_id,kind,payload,summary) VALUES(?,?,?,?,?)').run(user.id, ctx.grant_id ?? null, kind, JSON.stringify(args), String(summary).slice(0, 300)).lastInsertRowid);
  notify([user.id], 'draft_created', (tr) => ({ title: 'BoteSplit', body: tr.t('An assistant proposed a change: {summary}', { summary: String(summary).slice(0, 120) }), url: '/#/' }));
  return { status: 'pending_confirmation', id, note: 'Nothing has changed yet: the user must confirm it in the BoteSplit app.' };
}

export const listActions = (userId) => db.prepare('SELECT a.id,a.kind,a.summary,a.created_at,c.name app FROM pending_actions a LEFT JOIN oauth_grants g ON g.id=a.grant_id LEFT JOIN oauth_clients c ON c.client_id=g.client_id WHERE a.user_id=? ORDER BY a.id DESC').all(userId);
export function confirmAction(user, id) {
  const row = db.prepare('SELECT * FROM pending_actions WHERE id=? AND user_id=?').get(id, user.id); if (!row) throw notFound();
  const result = KINDS[row.kind].run(user, JSON.parse(row.payload)); db.prepare('DELETE FROM pending_actions WHERE id=?').run(id);
  audit('assistant.confirm', { user, detail: `${row.kind}: ${row.summary}`.slice(0, 200) }); return { ok: true, result };
}
export const rejectAction = (user, id) => { db.prepare('DELETE FROM pending_actions WHERE id=? AND user_id=?').run(id, user.id); return { ok: true }; };
