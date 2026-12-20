import { db } from '../db/index.js';
import { bad } from '../lib/errors.js';
import { parse, z, text, isoDate } from '../lib/validate.js';
import { CATEGORIES } from '../../shared/finance.js';
import { loadGroup, myMember, memberIn } from './groups.js';
import { saveReceipt } from './receipts.js';
import { notify } from './notify.js';

const id = z.number().int().positive();
/** What an assistant may propose. Nothing here becomes a real expense until a person confirms it in the app. */
export const draftSchema = z.object({
  description: text(120, { min: 1 }), amount: z.number().int().positive().max(100_000_000_00), date: isoDate.optional(), category: z.enum(CATEGORIES).optional(),
  paid_by: id.nullable().optional(), from_pool: z.boolean().optional(), participants: z.array(id).max(200).optional(), notes: text(500).optional(),
});

export function createDraft(user, groupId, input, image) {
  const g = loadGroup(groupId); myMember(g.id, user);
  if (g.archived) throw bad('The group is archived (read-only)');
  if (db.prepare('SELECT COUNT(*) n FROM expense_drafts WHERE user_id=?').get(user.id).n >= 50) throw bad('Too many pending drafts: review the existing ones first');
  const d = parse(draftSchema, input);
  if (d.paid_by) memberIn(g.id, d.paid_by);
  for (const m of d.participants || []) memberIn(g.id, m);
  let receipt_id = null;
  if (image) receipt_id = saveReceipt(user, g.id, image).id;
  const r = db.prepare('INSERT INTO expense_drafts(group_id,user_id,source,payload,receipt_id) VALUES(?,?,?,?,?)').run(g.id, user.id, 'mcp', JSON.stringify(d), receipt_id);
  notify([user.id], 'draft_created', (tr) => ({ title: g.name, body: tr.t('An assistant proposed an expense: {description}', { description: d.description }), url: `/#/g/${g.id}` }));
  return { id: Number(r.lastInsertRowid), status: 'pending_confirmation' };
}
export const listDrafts = (user, groupId) => db.prepare('SELECT * FROM expense_drafts WHERE user_id=? AND (? IS NULL OR group_id=?) ORDER BY id DESC').all(user.id, groupId ?? null, groupId ?? null)
  .map((d) => ({ id: d.id, group_id: d.group_id, source: d.source, receipt_id: d.receipt_id, created_at: d.created_at, ...JSON.parse(d.payload) }));
export const deleteDraft = (user, draftId) => db.prepare('DELETE FROM expense_drafts WHERE id=? AND user_id=?').run(draftId, user.id);
