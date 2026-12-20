// Where the user is (approximately) and which currency that implies. No location permission and no network call:
// the browser's time zone identifies the country, and a static table gives its currency.
import { TZ_COUNTRY } from './geo-data.js';

/** ISO currency used in each country (the main one; euro-zone and currency unions included). */
const EUR = ['AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK', 'AD', 'MC', 'SM', 'VA', 'ME', 'XK', 'AX', 'BL', 'GF', 'GP', 'MF', 'MQ', 'PM', 'RE', 'TF', 'YT'];
const XOF = ['BJ', 'BF', 'CI', 'GW', 'ML', 'NE', 'SN', 'TG']; const XAF = ['CM', 'CF', 'TD', 'CG', 'GQ', 'GA']; const XCD = ['AG', 'AI', 'DM', 'GD', 'KN', 'LC', 'MS', 'VC'];
const ONE = { US: 'USD', GB: 'GBP', JP: 'JPY', CN: 'CNY', IN: 'INR', CA: 'CAD', AU: 'AUD', NZ: 'NZD', CH: 'CHF', LI: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', IS: 'ISK', PL: 'PLN', CZ: 'CZK', HU: 'HUF', RO: 'RON', BG: 'BGN', RS: 'RSD', BA: 'BAM', MK: 'MKD', AL: 'ALL', MD: 'MDL', UA: 'UAH', BY: 'BYN', RU: 'RUB', GE: 'GEL', AM: 'AMD', AZ: 'AZN', KZ: 'KZT', UZ: 'UZS', KG: 'KGS', TJ: 'TJS', TM: 'TMT', MN: 'MNT', TR: 'TRY',
  TH: 'THB', VN: 'VND', ID: 'IDR', MY: 'MYR', SG: 'SGD', PH: 'PHP', KH: 'KHR', LA: 'LAK', MM: 'MMK', BN: 'BND', TL: 'USD', HK: 'HKD', MO: 'MOP', TW: 'TWD', KR: 'KRW', KP: 'KPW', BD: 'BDT', LK: 'LKR', NP: 'NPR', BT: 'BTN', MV: 'MVR', PK: 'PKR', AF: 'AFN',
  MX: 'MXN', GT: 'GTQ', BZ: 'BZD', HN: 'HNL', NI: 'NIO', CR: 'CRC', PA: 'PAB', CU: 'CUP', DO: 'DOP', HT: 'HTG', JM: 'JMD', BS: 'BSD', BB: 'BBD', TT: 'TTD', CO: 'COP', VE: 'VES', EC: 'USD', PE: 'PEN', BO: 'BOB', CL: 'CLP', AR: 'ARS', UY: 'UYU', PY: 'PYG', BR: 'BRL', GY: 'GYD', SR: 'SRD', SV: 'USD', PR: 'USD',
  EG: 'EGP', MA: 'MAD', DZ: 'DZD', TN: 'TND', LY: 'LYD', SD: 'SDG', ET: 'ETB', KE: 'KES', TZ: 'TZS', UG: 'UGX', RW: 'RWF', BI: 'BIF', CD: 'CDF', NG: 'NGN', GH: 'GHS', ZA: 'ZAR', NA: 'NAD', BW: 'BWP', ZW: 'USD', ZM: 'ZMW', MZ: 'MZN', MW: 'MWK', AO: 'AOA', MG: 'MGA', MU: 'MUR', SC: 'SCR', GM: 'GMD', SL: 'SLE', LR: 'LRD', GN: 'GNF', MR: 'MRU', CV: 'CVE', SO: 'SOS', DJ: 'DJF', ER: 'ERN', SS: 'SSP', LS: 'LSL', SZ: 'SZL', ST: 'STN', KM: 'KMF',
  AE: 'AED', SA: 'SAR', QA: 'QAR', KW: 'KWD', BH: 'BHD', OM: 'OMR', YE: 'YER', IQ: 'IQD', IR: 'IRR', JO: 'JOD', LB: 'LBP', SY: 'SYP', IL: 'ILS', PS: 'ILS',
  FJ: 'FJD', PG: 'PGK', WS: 'WST', TO: 'TOP', VU: 'VUV', SB: 'SBD', GU: 'USD', AS: 'USD', MP: 'USD', VI: 'USD', PF: 'XPF', NC: 'XPF', WF: 'XPF', FO: 'DKK', GL: 'DKK', GI: 'GIP', JE: 'GBP', GG: 'GBP', IM: 'GBP', BM: 'BMD', KY: 'KYD', AW: 'AWG', BQ: 'USD', CK: 'NZD', CW: 'ANG', FM: 'USD', KI: 'AUD', MH: 'USD', NR: 'AUD', PW: 'USD', SX: 'ANG', TC: 'USD', TV: 'AUD', VG: 'USD' };
const CURRENCY_BY_COUNTRY = { ...ONE };
for (const c of EUR) CURRENCY_BY_COUNTRY[c] = 'EUR'; for (const c of XOF) CURRENCY_BY_COUNTRY[c] = 'XOF'; for (const c of XAF) CURRENCY_BY_COUNTRY[c] = 'XAF'; for (const c of XCD) CURRENCY_BY_COUNTRY[c] = 'XCD';

export const currencyOfCountry = (country) => CURRENCY_BY_COUNTRY[String(country || '').toUpperCase()] ?? null;
// Browsers differ on legacy vs modern IANA names (Asia/Calcutta vs Asia/Kolkata): look the other spelling up too.
const ALIASES = { 'Asia/Kolkata': 'Asia/Calcutta', 'Europe/Kyiv': 'Europe/Kiev', 'Asia/Ho_Chi_Minh': 'Asia/Saigon', 'Asia/Yangon': 'Asia/Rangoon', 'America/Argentina/Buenos_Aires': 'America/Buenos_Aires', 'America/Argentina/Cordoba': 'America/Cordoba', 'America/Argentina/Mendoza': 'America/Mendoza', 'Asia/Kathmandu': 'Asia/Katmandu', 'Asia/Thimphu': 'Asia/Thimbu', 'America/Indiana/Indianapolis': 'America/Indianapolis', 'America/Kentucky/Louisville': 'America/Louisville', 'Pacific/Chuuk': 'Pacific/Truk', 'Pacific/Pohnpei': 'Pacific/Ponape', 'Atlantic/Faroe': 'Atlantic/Faeroe', 'Asia/Macau': 'Asia/Macao', 'America/Nuuk': 'America/Godthab', 'Africa/Asmara': 'Africa/Asmera', 'Europe/Belfast': 'Europe/London' };
export const countryOfTimezone = (tz) => TZ_COUNTRY[tz] ?? TZ_COUNTRY[ALIASES[tz]] ?? null;
/** Currency suggested for the place the user is in right now (their device's time zone), or null if unknown. */
export function currencyForTimezone(tz) { return currencyOfCountry(countryOfTimezone(tz)); }
