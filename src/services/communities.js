import { db, tx } from '../db/index.js';
import { bad, forbidden, notFound } from '../lib/errors.js';
import { parse, z, text, currency, isoDate } from '../lib/validate.js';
import { computeBalances, suggestByUnit } from '../../shared/finance.js';
import { groupData, loadGroup, myMember, isGroupAdmin } from './groups.js';
import { paymentParts } from './ledger.js';

export const loadCommunity = (id) => { const c = db.prepare('SELECT * FROM communities WHERE id=?').get(id); if (!c) throw notFound('Community not found'); return c; };
/** The user must be a person of the community; otherwise 404 (existence is not revealed). */
export function myPerson(communityId, user) {
  const p = db.prepare('SELECT * FROM community_people WHERE community_id=? AND user_id=?').get(communityId, user.id);
  if (!p) throw notFound('Community not found');
  return p;
}
export const isCommunityAdmin = (p) => p.role === 'owner' || p.role === 'admin';
const requireAdmin = (communityId, user) => { const p = myPerson(communityId, user); if (!isCommunityAdmin(p)) throw forbidden(); return p; };

export function ensurePerson(communityId, user) {
  return db.prepare('SELECT * FROM community_people WHERE community_id=? AND user_id=?').get(communityId, user.id)
    ?? db.prepare('SELECT * FROM community_people WHERE id=?').get(db.prepare('INSERT INTO community_people(community_id,user_id,name) VALUES(?,?,?)').run(communityId, user.id, user.display_name).lastInsertRowid);
}

export const communitySchema = z.object({ name: text(80, { min: 1 }), description: text(300).default(''), currency: currency.optional() });
export function createCommunity(user, input) {
  const x = parse(communitySchema, input);
  return tx(() => {
    const id = Number(db.prepare('INSERT INTO communities(name,description,currency,owner_id) VALUES(?,?,?,?)').run(x.name, x.description, x.currency ?? user.currency, user.id).lastInsertRowid);
    db.prepare("INSERT INTO community_people(community_id,user_id,name,role) VALUES(?,?,?,'owner')").run(id, user.id, user.display_name);
    return { id };
  });
}

/** Gives a group member an identity in the community: the user's own person, a chosen existing person, or a new one. */
export function linkMemberToCommunity(member, communityId, { personId = null } = {}) {
  let person;
  if (member.user_id) person = ensurePerson(communityId, db.prepare('SELECT * FROM users WHERE id=?').get(member.user_id));
  else if (personId) { person = db.prepare('SELECT * FROM community_people WHERE id=? AND community_id=?').get(personId, communityId); if (!person) throw bad('Invalid member'); }
  else person = db.prepare('SELECT * FROM community_people WHERE id=?').get(db.prepare('INSERT INTO community_people(community_id,user_id,name) VALUES(?,NULL,?)').run(communityId, member.name).lastInsertRowid);
  db.prepare('UPDATE members SET person_id=? WHERE id=?').run(person.id, member.id);
  return person;
}
/** A person without account becomes a registered user (claimed by invitation): merge with the user's own person if they already have one. */
export function claimPerson(member, user, communityId) {
  const ghost = db.prepare('SELECT * FROM community_people WHERE id=?').get(member.person_id);
  const own = db.prepare('SELECT * FROM community_people WHERE community_id=? AND user_id=?').get(communityId, user.id);
  if (ghost && !ghost.user_id && own && own.id !== ghost.id) { db.prepare('UPDATE members SET person_id=? WHERE person_id=?').run(own.id, ghost.id); db.prepare('DELETE FROM community_people WHERE id=?').run(ghost.id); }
  else if (ghost && !ghost.user_id) db.prepare('UPDATE community_people SET user_id=?, name=? WHERE id=?').run(user.id, user.display_name, ghost.id);
  else if (!ghost) ensurePerson(communityId, user), db.prepare('UPDATE members SET person_id=(SELECT id FROM community_people WHERE community_id=? AND user_id=?) WHERE id=?').run(communityId, user.id, member.id);
}

/** Moves a standalone group into a community (or out of it). The caller must administer the group and belong to the community. */
export function setGroupCommunity(user, groupId, communityId) {
  const g = loadGroup(groupId); const me = myMember(g.id, user); if (!isGroupAdmin(me)) throw forbidden();
  tx(() => {
    if (communityId) { loadCommunity(communityId); myPerson(communityId, user); }
    db.prepare('UPDATE groups SET community_id=? WHERE id=?').run(communityId ?? null, g.id);
    db.prepare('UPDATE members SET person_id=NULL WHERE group_id=?').run(g.id);
    if (communityId) for (const m of db.prepare('SELECT * FROM members WHERE group_id=?').all(g.id)) linkMemberToCommunity(m, communityId);
  });
  return { ok: true };
}

const addTo = (map, cur, id, name, net) => { if (!map.has(cur)) map.set(cur, new Map()); const m = map.get(cur); const n = m.get(id) ?? { id, name, net: 0 }; n.net += net; m.set(id, n); };

/** Everything the community screen needs: groups, people, balances per currency, an optional converted plan, payments. */
export function communityData(community, user) {
  const me = myPerson(community.id, user);
  const people = db.prepare('SELECT id,user_id,name,role,household_id FROM community_people WHERE community_id=? ORDER BY id').all(community.id);
  const unitOf = new Map(people.map((p) => [p.id, p.household_id ? `h${p.household_id}` : null]));
  const groups = db.prepare('SELECT * FROM groups WHERE community_id=? ORDER BY archived, id DESC').all(community.id);
  const nets = new Map(); const summaries = [];
  for (const g of groups) {
    const b = computeBalances(groupData(g.id));
    summaries.push({ id: g.id, name: g.name, currency: g.currency, archived: !!g.archived, members: b.members.length, total_spent: b.totalSpent, pool_balance: b.pool.balance, mine: !!db.prepare('SELECT 1 FROM members WHERE group_id=? AND user_id=?').get(g.id, user.id) });
    for (const m of b.members) if (m.person_id) addTo(nets, g.currency, m.person_id, m.name, m.net);
    if (b.pool.balance !== 0) addTo(nets, g.currency, `f${g.id}`, `Fund · ${g.name}`, -b.pool.balance);
  }
  const settlements = db.prepare('SELECT * FROM community_settlements WHERE community_id=? ORDER BY date DESC, id DESC').all(community.id).map((s) => ({ ...s,
    parts: db.prepare('SELECT method,amount FROM community_settlement_parts WHERE settlement_id=?').all(s.id) }));
  const pname = new Map(people.map((p) => [p.id, p.name]));
  for (const s of settlements) { addTo(nets, s.currency, s.from_person, pname.get(s.from_person), s.amount); addTo(nets, s.currency, s.to_person, pname.get(s.to_person), -s.amount); }
  const nodes = (m) => [...m.values()].map((n) => ({ ...n, unit: typeof n.id === 'number' ? unitOf.get(n.id) ?? null : null }));
  const none = { balance: 0, deposits: 0, spent: 0 };
  const currencies = [...nets.entries()].map(([cur, m]) => { const ns = nodes(m); return { currency: cur, nodes: ns, suggestions: suggestByUnit(ns, none) }; });
  const rates = Object.fromEntries(db.prepare('SELECT currency,rate FROM community_rates WHERE community_id=?').all(community.id).map((r) => [r.currency, r.rate]));
  rates[community.currency] = 1;
  const missing = currencies.map((c) => c.currency).filter((c) => !(c in rates));
  let converted = null;
  if (currencies.length && !missing.length) {
    const all = new Map();
    for (const c of currencies) for (const n of c.nodes) { const k = n.id; const e = all.get(k) ?? { id: n.id, name: n.name, net: 0, unit: n.unit }; e.net += Math.round(n.net * rates[c.currency]); all.set(k, e); }
    const ns = [...all.values()]; const resid = ns.reduce((a, n) => a + n.net, 0);
    if (resid !== 0) { const big = ns.reduce((a, n) => (Math.abs(n.net) > Math.abs(a.net) ? n : a), ns[0]); big.net -= resid; } // keep the total at exactly zero after rounding
    converted = { currency: community.currency, nodes: ns, suggestions: suggestByUnit(ns, none) };
  }
  return { community: { id: community.id, name: community.name, description: community.description, currency: community.currency }, me: me.id, my_role: me.role, people, groups: summaries, currencies, converted, missing_rates: missing, rates, settlements: settlements.map((s) => ({ ...s, from_name: pname.get(s.from_person), to_name: pname.get(s.to_person) })) };
}

export const cSettlementSchema = z.object({ from_person: z.number().int().positive(), to_person: z.number().int().positive(), currency, amount: z.number().int().positive().max(100_000_000_00), date: isoDate, parts: z.array(z.object({ method: text(40, { min: 1 }), amount: z.number().int().positive() })).min(1).max(8).optional(), method: text(40, { min: 1 }).optional(), note: text(200).default('') });
export function createCommunitySettlement(user, communityId, input) {
  const c = loadCommunity(communityId); myPerson(c.id, user);
  const x = parse(cSettlementSchema, input);
  if (x.from_person === x.to_person) throw bad('Source and destination are the same');
  for (const pid of [x.from_person, x.to_person]) if (!db.prepare('SELECT 1 FROM community_people WHERE id=? AND community_id=?').get(pid, c.id)) throw bad('Invalid member');
  const parts = paymentParts(x);
  return tx(() => {
    const id = Number(db.prepare('INSERT INTO community_settlements(community_id,from_person,to_person,currency,amount,date,note,created_by) VALUES(?,?,?,?,?,?,?,?)').run(c.id, x.from_person, x.to_person, x.currency, x.amount, x.date, x.note, user.id).lastInsertRowid);
    for (const p of parts) db.prepare('INSERT INTO community_settlement_parts(settlement_id,method,amount) VALUES(?,?,?)').run(id, p.method, p.amount);
    return { id };
  });
}
export function deleteCommunitySettlement(user, id) {
  const s = db.prepare('SELECT * FROM community_settlements WHERE id=?').get(id); if (!s) return { id, gone: true };
  const me = myPerson(s.community_id, user); if (!isCommunityAdmin(me) && s.created_by !== user.id) throw forbidden('Only its creator or a group administrator');
  db.prepare('DELETE FROM community_settlements WHERE id=?').run(id); return { id };
}

export function setRates(user, communityId, rates) {
  requireAdmin(communityId, user);
  const r = parse(z.record(currency, z.number().positive().max(1e9)), rates); const c = loadCommunity(communityId);
  tx(() => { for (const [cur, rate] of Object.entries(r)) { if (cur === c.currency) continue; db.prepare('INSERT INTO community_rates(community_id,currency,rate) VALUES(?,?,?) ON CONFLICT(community_id,currency) DO UPDATE SET rate=excluded.rate,updated_at=datetime(\'now\')').run(communityId, cur, rate); } });
  return { ok: true };
}
/** Replaces the community's households: each list is a set of people who settle together. */
export function setCommunityHouseholds(user, communityId, lists) {
  requireAdmin(communityId, user);
  const ls = parse(z.array(z.array(z.number().int().positive()).min(2).max(20)).max(50), lists);
  tx(() => {
    db.prepare('UPDATE community_people SET household_id=NULL WHERE community_id=?').run(communityId); db.prepare('DELETE FROM households WHERE community_id=?').run(communityId);
    for (const ids of ls) { const hid = Number(db.prepare("INSERT INTO households(community_id,name) VALUES(?,'')").run(communityId).lastInsertRowid);
      for (const pid of ids) db.prepare('UPDATE community_people SET household_id=? WHERE id=? AND community_id=?').run(hid, pid, communityId); }
  });
  return { ok: true };
}
/** Same for one group (used by groups that are not in a community, or to override inside one). */
export function setGroupHouseholds(user, groupId, lists) {
  const g = loadGroup(groupId); const me = myMember(g.id, user); if (!isGroupAdmin(me)) throw forbidden();
  const ls = parse(z.array(z.array(z.number().int().positive()).min(2).max(20)).max(50), lists);
  tx(() => {
    db.prepare('UPDATE members SET household_id=NULL WHERE group_id=?').run(g.id); db.prepare('DELETE FROM households WHERE group_id=?').run(g.id);
    for (const ids of ls) { const hid = Number(db.prepare("INSERT INTO households(group_id,name) VALUES(?,'')").run(g.id).lastInsertRowid);
      for (const mid of ids) db.prepare('UPDATE members SET household_id=? WHERE id=? AND group_id=?').run(hid, mid, g.id); }
  });
  return { ok: true };
}
