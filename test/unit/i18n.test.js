import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { LOCALES, SUPPORTED, negotiate, parseAcceptLanguage, makeTranslator, dirOf } from '../../shared/i18n.js';

const dir = path.resolve('shared/locales');
const load = (c) => JSON.parse(fs.readFileSync(path.join(dir, `${c}.json`), 'utf8'));

test('24 languages: the 20 most widely used plus Catalan and Galician, with right-to-left flags', () => {
  assert.equal(SUPPORTED.length, 24);
  for (const c of ['en', 'es', 'zh', 'hi', 'ar', 'fr', 'pt', 'ru', 'de', 'ja', 'ko', 'it', 'tr', 'id', 'vi', 'pl', 'nl', 'bn', 'th', 'uk', 'fa', 'ur', 'ca', 'gl']) assert.ok(SUPPORTED.includes(c), c);
  assert.deepEqual(LOCALES.filter((l) => l.dir === 'rtl').map((l) => l.code).sort(), ['ar', 'fa', 'ur']); assert.equal(dirOf('ar'), 'rtl'); assert.equal(dirOf('en'), 'ltr');
});
test('negotiation: device language → supported language (regions and scripts fall back to the base language)', () => {
  assert.equal(negotiate(['pt-BR', 'en']), 'pt'); assert.equal(negotiate(['zh-Hant-TW']), 'zh'); assert.equal(negotiate(['es-MX']), 'es'); assert.equal(negotiate(['xx-YY', 'fr-CA']), 'fr');
  assert.equal(negotiate(['nb-NO']), 'en'); assert.equal(negotiate([]), 'en'); assert.equal(negotiate(['AR_sa']), 'ar'); assert.equal(negotiate(['gl-ES']), 'gl');
  assert.deepEqual(parseAcceptLanguage('fr-CH, fr;q=0.9, en;q=0.8, de;q=0.7, *;q=0.5'), ['fr-CH', 'fr', 'en', 'de']);
});
test('translator: interpolation and English fallback for missing keys', () => {
  const { t } = makeTranslator({ 'Hello {name}': 'Hola {name}' }, 'es');
  assert.equal(t('Hello {name}', { name: 'Ana' }), 'Hola Ana'); assert.equal(t('Untranslated {x}', { x: 1 }), 'Untranslated 1'); assert.equal(t('Hello {name}'), 'Hola {name}');
});
test('plurals follow each language\'s CLDR rules (ru: one/few/many, ar: six forms, ja: one form)', () => {
  const key = '{count} member'; const other = '{count} members';
  const ru = makeTranslator(load('ru'), 'ru'); const pick = (tr, n) => tr.tp(key, other, n).replace(/\d+/, '#');
  assert.equal(pick(ru, 1), '# участник'); assert.equal(pick(ru, 3), '# участника'); assert.equal(pick(ru, 5), '# участников'); assert.equal(pick(ru, 21), '# участник');
  const ar = makeTranslator(load('ar'), 'ar'); assert.equal(pick(ar, 2), '# عضوان'); assert.equal(pick(ar, 5), '# أعضاء'); assert.equal(pick(ar, 11), '# عضوًا');
  assert.equal(pick(makeTranslator(load('ja'), 'ja'), 7), '# 人のメンバー'); assert.equal(pick(makeTranslator({}, 'en'), 1), '# member'); assert.equal(pick(makeTranslator({}, 'en'), 2), '# members');
});
test('every locale file is valid JSON, complete and has no empty or placeholder-broken entries (same check as `npm run i18n:check`)', async () => {
  const { extract, UNTRANSLATED } = await import('../../scripts/i18n.mjs'); const { singles, plurals } = extract(); const en = load('en');
  for (const k of [...singles, ...plurals.keys()]) assert.ok(k in en, `en.json is stale: run npm run i18n:extract (missing «${k}»)`);
  for (const k of UNTRANSLATED) assert.ok(!(k in en), `${k} should not be translated`);
  const ph = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join();
  for (const code of SUPPORTED.filter((c) => c !== 'en')) {
    const cat = load(code); assert.deepEqual(Object.keys(cat).sort(), Object.keys(en).sort(), `${code}: keys differ from en.json`);
    for (const [k, v] of Object.entries(cat)) { const forms = typeof v === 'string' ? [v] : Object.values(v); assert.ok(forms.every((f) => f.trim()), `${code}: empty «${k}»`); const want = ph(typeof en[k] === 'string' ? k : en[k].other); for (const f of forms) assert.equal(ph(f), want, `${code}: placeholders in «${k}»`); }
  }
});
test('server messages are translated per request language and notifications per recipient language', async () => {
  await import('../helpers.js'); const { translatorFor } = await import('../../src/lib/i18n.js');
  assert.equal(translatorFor('es').t('Incorrect username or password'), 'Usuario o contraseña incorrectos'); assert.equal(translatorFor('xx').t('Incorrect username or password'), 'Incorrect username or password');
  assert.match(translatorFor('de').t('{name} added an expense of {amount}', { name: 'Ana', amount: '5 €' }), /Ana .* 5 €/); assert.equal(translatorFor('ja').locale, 'ja');
});
