import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUPPORTED, DEFAULT_LOCALE, makeTranslator, negotiate, parseAcceptLanguage, isSupported } from '../../shared/i18n.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'shared', 'locales');
const translators = new Map();
for (const code of SUPPORTED) {
  let catalog = {};
  try { catalog = JSON.parse(fs.readFileSync(path.join(dir, `${code}.json`), 'utf8')); } catch { /* missing catalog: English fallback */ }
  translators.set(code, makeTranslator(catalog, code));
}
export const translatorFor = (locale) => translators.get(isSupported(locale) ? locale : DEFAULT_LOCALE);

/** Marks a string for extraction without translating it yet (translated later, at response time). */
export const N_ = (s) => s;

/** The language of a request: explicit X-Locale header (the UI language chosen in the app), else Accept-Language. */
export function requestLocale(req) {
  const x = String(req.headers['x-locale'] || '');
  if (isSupported(x)) return x;
  return negotiate(parseAcceptLanguage(req.headers['accept-language']));
}
