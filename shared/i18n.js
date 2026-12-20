// Pure i18n core shared by the server and the browser. Natural keys: the English source text IS the key,
// so an untranslated string simply shows in English. Placeholders use {name}. Plurals: tp(one, other, count).

/** Supported UI languages (the 24 most widely used, plus Catalan and Galician for the Spanish co-official languages). */
export const LOCALES = [
  { code: 'en', name: 'English', dir: 'ltr' }, { code: 'es', name: 'Español', dir: 'ltr' }, { code: 'zh', name: '中文（简体）', dir: 'ltr' },
  { code: 'hi', name: 'हिन्दी', dir: 'ltr' }, { code: 'ar', name: 'العربية', dir: 'rtl' }, { code: 'fr', name: 'Français', dir: 'ltr' },
  { code: 'pt', name: 'Português', dir: 'ltr' }, { code: 'ru', name: 'Русский', dir: 'ltr' }, { code: 'de', name: 'Deutsch', dir: 'ltr' },
  { code: 'ja', name: '日本語', dir: 'ltr' }, { code: 'ko', name: '한국어', dir: 'ltr' }, { code: 'it', name: 'Italiano', dir: 'ltr' },
  { code: 'tr', name: 'Türkçe', dir: 'ltr' }, { code: 'id', name: 'Bahasa Indonesia', dir: 'ltr' }, { code: 'vi', name: 'Tiếng Việt', dir: 'ltr' },
  { code: 'pl', name: 'Polski', dir: 'ltr' }, { code: 'nl', name: 'Nederlands', dir: 'ltr' }, { code: 'bn', name: 'বাংলা', dir: 'ltr' },
  { code: 'th', name: 'ไทย', dir: 'ltr' }, { code: 'uk', name: 'Українська', dir: 'ltr' }, { code: 'fa', name: 'فارسی', dir: 'rtl' },
  { code: 'ur', name: 'اردو', dir: 'rtl' }, { code: 'ca', name: 'Català', dir: 'ltr' }, { code: 'gl', name: 'Galego', dir: 'ltr' },
];
export const SUPPORTED = LOCALES.map((l) => l.code);
export const DEFAULT_LOCALE = 'en';
export const dirOf = (code) => LOCALES.find((l) => l.code === code)?.dir ?? 'ltr';
export const isSupported = (code) => SUPPORTED.includes(code);

/** Picks the best supported language from a list of BCP-47 tags (navigator.languages or Accept-Language). */
export function negotiate(preferred = [], fallback = DEFAULT_LOCALE) {
  for (const raw of preferred) {
    const tag = String(raw || '').toLowerCase().replace('_', '-');
    if (isSupported(tag)) return tag;
    const base = tag.split('-')[0];
    if (isSupported(base)) return base; // pt-BR → pt, zh-Hant-TW → zh, es-MX → es…
  }
  return fallback;
}
/** Parses an Accept-Language header into tags ordered by quality. */
export function parseAcceptLanguage(header = '') {
  return String(header).split(',').map((p) => { const [tag, q] = p.trim().split(';q='); return { tag, q: q ? Number(q) : 1 }; })
    .filter((x) => x.tag && x.tag !== '*').sort((a, b) => b.q - a.q).map((x) => x.tag);
}

const fill = (s, params) => (params ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m)) : String(s));

/** Builds a translator from a catalog ({ "English text": "translation" | { one, other, few… } }). */
export function makeTranslator(catalog = {}, locale = DEFAULT_LOCALE) {
  const rules = new Intl.PluralRules(locale);
  const enRules = new Intl.PluralRules('en');
  const t = (key, params) => { const v = catalog[key]; return fill(typeof v === 'string' && v ? v : key, params); };
  const tp = (one, other, count, params) => {
    const p = { count, ...params }; const v = catalog[one];
    if (v && typeof v === 'object') return fill(v[rules.select(count)] ?? v.other ?? other, p);
    return fill(enRules.select(count) === 'one' ? one : other, p);
  };
  return { t, tp, locale };
}
