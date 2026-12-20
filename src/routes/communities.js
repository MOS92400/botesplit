import { db } from '../db/index.js';
import { bad, forbidden } from '../lib/errors.js';
import { parse, z, text, currency } from '../lib/validate.js';
import { requireUser } from '../services/auth.js';
import { loadCommunity, myPerson, isCommunityAdmin, createCommunity, communityData, setRates, setCommunityHouseholds, setGroupHouseholds, setGroupCommunity } from '../services/communities.js';

export default async function communityRoutes(app) {
  app.get('/api/communities', async (req) => {
    const u = requireUser(req);
    return db.prepare(`SELECT c.id,c.name,c.description,c.currency,(SELECT COUNT(*) FROM groups g WHERE g.community_id=c.id) groups,(SELECT COUNT(*) FROM community_people p WHERE p.community_id=c.id) people
      FROM communities c JOIN community_people me ON me.community_id=c.id AND me.user_id=? ORDER BY c.id DESC`).all(u.id);
  });
  app.post('/api/communities', async (req) => createCommunity(requireUser(req), req.body));
  app.get('/api/communities/:id/data', async (req) => { const u = requireUser(req); return communityData(loadCommunity(Number(req.params.id)), u); });
  app.patch('/api/communities/:id', async (req) => {
    const u = requireUser(req); const c = loadCommunity(Number(req.params.id)); if (!isCommunityAdmin(myPerson(c.id, u))) throw forbidden();
    const b = parse(z.object({ name: text(80, { min: 1 }), description: text(300), currency }).partial(), req.body);
    db.prepare('UPDATE communities SET name=?,description=?,currency=? WHERE id=?').run(b.name ?? c.name, b.description ?? c.description, b.currency ?? c.currency, c.id); return { ok: true };
  });
  app.delete('/api/communities/:id', async (req) => {
    const u = requireUser(req); const c = loadCommunity(Number(req.params.id)); if (myPerson(c.id, u).role !== 'owner') throw forbidden('Only the owner can delete the group');
    db.prepare('UPDATE members SET person_id=NULL WHERE group_id IN (SELECT id FROM groups WHERE community_id=?)').run(c.id); db.prepare('DELETE FROM communities WHERE id=?').run(c.id); return { ok: true }; // groups stay, as standalone groups
  });
  app.put('/api/communities/:id/rates', async (req) => setRates(requireUser(req), Number(req.params.id), req.body?.rates));
  app.put('/api/communities/:id/households', async (req) => setCommunityHouseholds(requireUser(req), Number(req.params.id), req.body?.households));
  app.post('/api/communities/:id/people', async (req) => {
    const u = requireUser(req); const c = loadCommunity(Number(req.params.id)); if (!isCommunityAdmin(myPerson(c.id, u))) throw forbidden();
    const { name } = parse(z.object({ name: text(60, { min: 1 }) }), req.body);
    if (db.prepare('SELECT COUNT(*) n FROM community_people WHERE community_id=?').get(c.id).n >= 200) throw bad('Maximum 200 members');
    return { id: Number(db.prepare('INSERT INTO community_people(community_id,name) VALUES(?,?)').run(c.id, name).lastInsertRowid) };
  });
  app.patch('/api/communities/:id/people/:pid', async (req) => {
    const u = requireUser(req); const c = loadCommunity(Number(req.params.id)); const me = myPerson(c.id, u);
    const b = parse(z.object({ name: text(60, { min: 1 }), role: z.enum(['admin', 'member']) }).partial(), req.body);
    const p = db.prepare('SELECT * FROM community_people WHERE id=? AND community_id=?').get(Number(req.params.pid), c.id); if (!p) throw bad('Invalid member');
    if (!isCommunityAdmin(me) && p.id !== me.id) throw forbidden();
    if (b.name) db.prepare('UPDATE community_people SET name=? WHERE id=?').run(b.name, p.id);
    if (b.role) { if (me.role !== 'owner' || p.role === 'owner' || !p.user_id) throw forbidden(); db.prepare('UPDATE community_people SET role=? WHERE id=?').run(b.role, p.id); }
    return { ok: true };
  });
  app.put('/api/groups/:id/households', async (req) => setGroupHouseholds(requireUser(req), Number(req.params.id), req.body?.households));
  app.put('/api/groups/:id/community', async (req) => setGroupCommunity(requireUser(req), Number(req.params.id), parse(z.object({ community_id: z.number().int().positive().nullable() }), req.body).community_id));
}
