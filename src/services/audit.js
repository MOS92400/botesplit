import { db } from '../db/index.js';

/** Audit log of security and administration events (visible to administrators only). */
export function audit(action, { req, user, detail = '' } = {}) {
  db.prepare('INSERT INTO audit_log(user_id,actor,action,detail,ip) VALUES(?,?,?,?,?)')
    .run(user?.id ?? null, user?.username ?? null, action, String(detail).slice(0, 300), req?.ip ?? null);
}
export const purgeAudit = (days = 180) => db.prepare(`DELETE FROM audit_log WHERE at < datetime('now', ?)`).run(`-${days} days`);
