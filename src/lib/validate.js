import { z } from 'zod';
import { bad } from './errors.js';
import { N_ } from './i18n.js';

export { z };

/** Validates `data` with a zod schema; throws a 400 with a translatable message (never internal details). */
export function parse(schema, data) {
  const r = schema.safeParse(data ?? {});
  if (!r.success) {
    const i = r.error.issues[0];
    if (i.code === 'too_big' && i.origin === 'string') throw bad(N_('Maximum {max} characters'), { max: i.maximum });
    if (i.code === 'too_small' && i.origin === 'string') throw bad(N_('A required value is missing'));
    throw bad(i.message && !i.message.startsWith('Invalid ') ? i.message : N_('Invalid value'));
  }
  return r.data;
}

export const text = (max, { min = 0 } = {}) => z.string().trim().min(min).max(max);
const realDate = (s) => { const [y, m, d] = s.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, N_('Invalid date')).refine(realDate, N_('Invalid date'));
export const id = z.coerce.number().int().positive();
export const currency = z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, N_('Invalid currency'));
export const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, N_('Invalid colour'));
