import { db } from '../db/index.js';
import { HttpError } from '../lib/errors.js';
import { parse, z } from '../lib/validate.js';
import * as L from './ledger.js';
import * as C from './communities.js';

/**
 * Sync of operations made offline (and also the normal online write path).
 * Each operation carries a `client_id` (UUID) generated on the device: the server processes it exactly ONCE
 * and stores the result, so retries after a network cut never duplicate expenses.
 */
const envelope = z.object({
  client_id: z.string().uuid(),
  type: z.enum(['expense.create', 'expense.update', 'expense.delete', 'pool.create', 'pool.delete', 'settlement.create', 'settlement.delete', 'csettlement.create', 'csettlement.delete']),
  community_id: z.number().int().positive().optional(),
  group_id: z.number().int().positive().optional(),
  target_id: z.number().int().positive().optional(),
  base_version: z.number().int().positive().optional(),
  payload: z.unknown().optional(),
});
export const syncBody = z.object({ ops: z.array(z.unknown()).min(1).max(100) });

function run(user, op) {
  const need = (k) => { if (op[k] === undefined) throw new HttpError(400, `Falta ${k}`); return op[k]; };
  switch (op.type) {
    case 'expense.create': return L.createExpense(user, need('group_id'), op.payload);
    case 'expense.update': return L.updateExpense(user, need('target_id'), op.payload, need('base_version'));
    case 'expense.delete': return L.deleteExpense(user, need('target_id'), need('base_version'));
    case 'pool.create': return L.createPoolMove(user, need('group_id'), op.payload);
    case 'pool.delete': return L.deletePoolMove(user, need('target_id'));
    case 'settlement.create': return L.createSettlement(user, need('group_id'), op.payload);
    case 'settlement.delete': return L.deleteSettlement(user, need('target_id'));
    case 'csettlement.create': return C.createCommunitySettlement(user, need('community_id'), op.payload);
    case 'csettlement.delete': return C.deleteCommunitySettlement(user, need('target_id'));
    default: throw new HttpError(400, 'Unknown operation');
  }
}

export function processOps(user, rawOps) {
  const results = [];
  for (const raw of rawOps) {
    let op;
    try { op = parse(envelope, raw); } catch (e) { results.push({ client_id: raw?.client_id ?? null, status: 'error', error: e.message, permanent: true }); continue; }
    const done = db.prepare('SELECT result FROM client_ops WHERE user_id=? AND client_id=?').get(user.id, op.client_id);
    if (done) { results.push(JSON.parse(done.result)); continue; }
    let result;
    try { result = { client_id: op.client_id, status: 'ok', ...run(user, op) }; }
    catch (e) {
      if (e instanceof L.ConflictError) result = { client_id: op.client_id, status: 'conflict', reason: e.reason, current: e.current };
      else if (e instanceof HttpError && e.status < 500) result = { client_id: op.client_id, status: 'error', error: e.message, permanent: true, http: e.status };
      else throw e; // unexpected error: not memoised, so it can be retried
    }
    db.prepare('INSERT OR REPLACE INTO client_ops(client_id,user_id,result) VALUES(?,?,?)').run(op.client_id, user.id, JSON.stringify(result));
    results.push(result);
  }
  return results;
}
export const purgeClientOps = (days = 30) => db.prepare(`DELETE FROM client_ops WHERE created_at < datetime('now', ?)`).run(`-${days} days`);
