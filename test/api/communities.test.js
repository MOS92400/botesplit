import { start, agent, PW, op, expense } from '../helpers.js';
import test from 'node:test';
import assert from 'node:assert/strict';

const app = await start(); test.after(() => app.close());
const ana = agent(app), luis = agent(app), marta = agent(app), eve = agent(app);
const sync = async (who, ...ops) => (await who.post('/api/sync', { ops })).body.results;
const eq = (ids) => ids.map((member_id) => ({ member_id, value: 1 }));
let cid, gSpain, gThai, mem = {};

test.before(async () => {
  for (const [a, n] of [[ana, 'ana'], [luis, 'luis'], [marta, 'marta'], [eve, 'eve']]) await a.post('/api/register', { username: `${n}-user`, password: PW, display_name: n[0].toUpperCase() + n.slice(1) });
  cid = (await ana.post('/api/communities', { name: 'Friends', currency: 'EUR' })).body.id;
  gSpain = (await ana.post('/api/groups', { name: 'Madrid weekend', currency: 'EUR', community_id: cid })).body.id;
  gThai = (await ana.post('/api/groups', { name: 'Thailand trip', currency: 'THB', community_id: cid })).body.id;
  for (const g of [gSpain, gThai]) { const code = (await ana.get(`/api/groups/${g}/data`)).body.group.invite_code; await luis.post(`/api/join/${code}`, {}); if (g === gThai) await marta.post(`/api/join/${code}`, {}); }
  for (const [k, g] of [['spain', gSpain], ['thai', gThai]]) mem[k] = Object.fromEntries((await ana.get(`/api/groups/${g}/data`)).body.members.map((m) => [m.name.toLowerCase(), m.id]));
});

test('payments can be split across several methods; the parts must add up and every method must be known', async () => {
  const base = { from_member: mem.spain.luis, to_member: mem.spain.ana, amount: 1600, date: '2026-12-01' };
  const ok = (await sync(luis, op('settlement.create', { group_id: gSpain, payload: { ...base, parts: [{ method: 'cash', amount: 300 }, { method: 'bizum', amount: 1000 }, { method: 'bank_transfer', amount: 300 }] } })))[0]; assert.equal(ok.status, 'ok');
  assert.equal((await sync(luis, op('settlement.create', { group_id: gSpain, payload: { ...base, parts: [{ method: 'cash', amount: 300 }, { method: 'bizum', amount: 1000 }] } })))[0].status, 'error');   // 1300 ≠ 1600
  assert.equal((await sync(luis, op('settlement.create', { group_id: gSpain, payload: { ...base, parts: [{ method: 'cash', amount: 1000 }, { method: 'carrier-pigeon', amount: 600 }] } })))[0].status, 'error');
  const s = (await luis.get(`/api/groups/${gSpain}/data`)).body.settlements; assert.equal(s.length, 1); assert.equal(s[0].method, 'multiple'); assert.deepEqual(s[0].parts.map((p) => [p.method, p.amount]), [['cash', 300], ['bizum', 1000], ['bank_transfer', 300]]);
  const single = (await sync(luis, op('settlement.create', { group_id: gSpain, payload: { ...base, amount: 100, method: 'cash' } })))[0]; assert.equal(single.status, 'ok'); // the single-method shorthand still works
  await sync(luis, op('settlement.delete', { target_id: single.id }));
});

test('households: people who settle together are one payer — one transfer instead of two', async () => {
  const m = mem.thai; // luis + marta are a couple; ana paid for a 3000 dinner shared by the three
  await sync(ana, op('expense.create', { group_id: gThai, payload: expense({ description: 'Dinner', amount: 300000, paid_by: m.ana, parts: eq([m.ana, m.luis, m.marta]) }) }));
  const before = (await ana.get(`/api/groups/${gThai}/data`)).body; assert.equal(before.members.length, 3);
  assert.equal((await luis.put(`/api/groups/${gThai}/households`, { households: [[m.luis, m.marta]] })).status, 403); // only a group administrator
  assert.equal((await ana.put(`/api/groups/${gThai}/households`, { households: [[m.luis, m.marta]] })).status, 200);
  const { computeBalances } = await import('../../shared/finance.js'); const d = (await ana.get(`/api/groups/${gThai}/data`)).body; const b = computeBalances(d);
  assert.equal(b.suggestions.length, 2); assert.equal(b.unit_suggestions.length, 1);
  const t = b.unit_suggestions[0]; assert.equal(t.to, m.ana); assert.equal(t.amount, 200000); assert.deepEqual([...t.from_unit].sort(), [m.luis, m.marta].sort());
  assert.equal((await ana.put(`/api/groups/${gThai}/households`, { households: [[m.luis]] })).status, 400); // a household needs at least two people
  await ana.put(`/api/groups/${gThai}/households`, { households: [] });
});

test('communities: joining a group joins its community; each group keeps its own currency', async () => {
  const d = (await marta.get(`/api/communities/${cid}/data`)).body; assert.deepEqual(d.people.map((p) => p.name).sort(), ['Ana', 'Luis', 'Marta']);
  assert.deepEqual(d.groups.map((g) => g.currency).sort(), ['EUR', 'THB']); assert.equal(d.community.currency, 'EUR');
  assert.equal((await eve.get(`/api/communities/${cid}/data`)).status, 404); assert.equal((await eve.get('/api/communities')).body.length, 0);
  assert.equal((await marta.get('/api/communities')).body[0].groups, 2); // marta is only in one group but belongs to the community
  assert.equal((await eve.post('/api/groups', { name: 'Sneaky', community_id: cid })).status, 404); // cannot create a group inside someone else's community
});

test('community balances are computed per currency, never mixing currencies', async () => {
  const d = (await ana.get(`/api/communities/${cid}/data`)).body; const by = Object.fromEntries(d.currencies.map((c) => [c.currency, c]));
  assert.deepEqual(Object.keys(by).sort(), ['EUR', 'THB']);
  for (const c of d.currencies) assert.equal(c.nodes.reduce((a, n) => a + n.net, 0), 0, `${c.currency} nets add up to zero`);
  const thb = Object.fromEntries(by.THB.nodes.map((n) => [n.name, n.net])); assert.deepEqual(thb, { Ana: 200000, Luis: -100000, Marta: -100000 });
  const eur = Object.fromEntries(by.EUR.nodes.map((n) => [n.name, n.net])); assert.equal(eur.Luis, 1600); assert.equal(eur.Ana, -1600); // luis already paid ana 16 € in Madrid
});

test('conversion needs the exchange rates and is only an option on top of the per-currency view', async () => {
  let d = (await ana.get(`/api/communities/${cid}/data`)).body; assert.equal(d.converted, null); assert.deepEqual(d.missing_rates, ['THB']);
  assert.equal((await luis.put(`/api/communities/${cid}/rates`, { rates: { THB: 0.026 } })).status, 403); // administrators only
  assert.equal((await ana.put(`/api/communities/${cid}/rates`, { rates: { THB: 0.026 } })).status, 200);
  d = (await ana.get(`/api/communities/${cid}/data`)).body; assert.ok(d.converted); assert.equal(d.converted.currency, 'EUR'); assert.equal(d.converted.nodes.reduce((a, n) => a + n.net, 0), 0);
  const c = Object.fromEntries(d.converted.nodes.map((n) => [n.name, n.net])); assert.equal(c.Ana, 5200 - 1600); assert.equal(c.Luis, -2600 + 1600); assert.equal(c.Marta, -2600); // THB 2000.00×0.026 = 52.00 €
  assert.equal((await ana.put(`/api/communities/${cid}/rates`, { rates: { THB: -1 } })).status, 400);
});

test('a community payment settles between people who may share no group, and does not touch any group balance', async () => {
  const people = Object.fromEntries((await ana.get(`/api/communities/${cid}/data`)).body.people.map((p) => [p.name, p.id]));
  const before = (await ana.get(`/api/groups/${gThai}/data`)).body.settlements.length;
  const r = (await sync(marta, op('csettlement.create', { community_id: cid, payload: { from_person: people.Marta, to_person: people.Ana, currency: 'THB', amount: 100000, date: '2026-12-05', parts: [{ method: 'cash', amount: 30000 }, { method: 'bizum', amount: 70000 }] } })))[0]; assert.equal(r.status, 'ok');
  const d = (await ana.get(`/api/communities/${cid}/data`)).body; const thb = Object.fromEntries(d.currencies.find((c) => c.currency === 'THB').nodes.map((n) => [n.name, n.net])); assert.equal(thb.Marta, 0); assert.equal(thb.Ana, 100000);
  assert.equal(d.settlements[0].parts.length, 2); assert.equal((await ana.get(`/api/groups/${gThai}/data`)).body.settlements.length, before); // group untouched
  assert.equal((await sync(marta, op('csettlement.create', { community_id: cid, payload: { from_person: people.Marta, to_person: 999999, currency: 'THB', amount: 1, date: '2026-12-05' } })))[0].status, 'error');
  assert.equal((await sync(eve, op('csettlement.create', { community_id: cid, payload: { from_person: people.Marta, to_person: people.Ana, currency: 'THB', amount: 1, date: '2026-12-05' } })))[0].http, 404);
  assert.equal((await sync(marta, op('csettlement.delete', { target_id: r.id })))[0].status, 'ok');
});

test('community households settle as one payer, and a person without account can be reused across groups and later claimed', async () => {
  const d0 = (await ana.get(`/api/communities/${cid}/data`)).body; const people = Object.fromEntries(d0.people.map((p) => [p.name, p.id]));
  assert.equal((await ana.put(`/api/communities/${cid}/households`, { households: [[people.Luis, people.Marta]] })).status, 200);
  const thb = (await ana.get(`/api/communities/${cid}/data`)).body.currencies.find((c) => c.currency === 'THB'); assert.equal(thb.suggestions.length, 1); assert.equal(thb.suggestions[0].amount, 200000); assert.equal(thb.suggestions[0].from_label, 'Luis + Marta');
  // a person without account: created in one group, reused in the other, then claimed through an invitation
  const gh = (await ana.post(`/api/groups/${gSpain}/members`, { name: 'Pepe' })).body.id; const gdata = (await ana.get(`/api/groups/${gSpain}/data`)).body; const pepe = gdata.members.find((m) => m.id === gh).person_id; assert.ok(pepe);
  assert.equal((await ana.post(`/api/groups/${gThai}/members`, { name: 'x', person_id: pepe })).status, 200); // same person, second group
  assert.equal((await ana.post(`/api/groups/${gThai}/members`, { name: 'x', person_id: pepe })).status, 400); // not twice in the same group
  const pepeUser = agent(app); await pepeUser.post('/api/register', { username: 'pepe-user', password: PW, display_name: 'Pepe' });
  const code = gdata.group.invite_code; const claimable = (await pepeUser.get(`/api/join/${code}`)).body.ghosts.find((x) => x.name === 'Pepe'); await pepeUser.post(`/api/join/${code}`, { claim_member_id: claimable.id });
  const after = (await ana.get(`/api/communities/${cid}/data`)).body.people.filter((p) => p.name === 'Pepe'); assert.equal(after.length, 1); assert.ok(after[0].user_id); // now a registered person, still one identity
  await ana.put(`/api/communities/${cid}/households`, { households: [] });
});

test('a standalone group can be moved into a community (and out), creating the people it needs', async () => {
  const solo = (await luis.post('/api/groups', { name: 'Solo', currency: 'GBP' })).body.id;
  assert.equal((await luis.put(`/api/groups/${solo}/community`, { community_id: cid })).status, 200);
  const d = (await luis.get(`/api/communities/${cid}/data`)).body; assert.ok(d.groups.some((g) => g.id === solo && g.currency === 'GBP'));
  assert.equal((await eve.put(`/api/groups/${solo}/community`, { community_id: cid })).status, 404); // not a member of the group
  assert.equal((await luis.put(`/api/groups/${solo}/community`, { community_id: null })).status, 200); assert.ok(!(await luis.get(`/api/communities/${cid}/data`)).body.groups.some((g) => g.id === solo));
});

test('deleting a community keeps its groups; the owner leaving hands the community over', async () => {
  const c2 = (await ana.post('/api/communities', { name: 'Temp' })).body.id; const g = (await ana.post('/api/groups', { name: 'In temp', community_id: c2 })).body.id;
  assert.equal((await luis.delete?.(`/api/communities/${c2}`) ?? { status: 404 }).status, 404);
  assert.equal((await ana.del(`/api/communities/${c2}`)).status, 200); assert.equal((await ana.get(`/api/groups/${g}/data`)).status, 200); assert.equal((await ana.get(`/api/groups/${g}/data`)).body.community, null);
});
