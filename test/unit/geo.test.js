import test from 'node:test';
import assert from 'node:assert/strict';
import { currencyForTimezone, currencyOfCountry, countryOfTimezone } from '../../shared/geo.js';
import { COUNTRIES } from '../../shared/countries.js';

test('the time zone gives the country and its currency (Spain → EUR, Thailand → THB…)', () => {
  const want = { 'Europe/Madrid': 'EUR', 'Atlantic/Canary': 'EUR', 'Asia/Bangkok': 'THB', 'America/New_York': 'USD', 'Asia/Tokyo': 'JPY', 'Europe/London': 'GBP', 'America/Sao_Paulo': 'BRL', 'Asia/Calcutta': 'INR', 'Asia/Kolkata': 'INR', 'Africa/Nairobi': 'KES', 'Europe/Zurich': 'CHF', 'Asia/Dubai': 'AED', 'Pacific/Auckland': 'NZD', 'Europe/Kyiv': 'UAH' };
  for (const [tz, cur] of Object.entries(want)) assert.equal(currencyForTimezone(tz), cur, tz);
  assert.equal(countryOfTimezone('Asia/Bangkok'), 'TH'); assert.equal(currencyForTimezone('Etc/UTC'), null); assert.equal(currencyForTimezone('Nowhere/Land'), null);
});
test('every country has a currency', () => { assert.deepEqual(COUNTRIES.filter((c) => !currencyOfCountry(c)), []); });
test('currencies are valid ISO-4217 codes that Intl knows how to format', () => {
  for (const c of COUNTRIES) assert.doesNotThrow(() => new Intl.NumberFormat('en', { style: 'currency', currency: currencyOfCountry(c) }), `${c}: ${currencyOfCountry(c)}`);
});
