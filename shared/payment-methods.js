// Payment-method catalogue for recording settlements. `countries` = ISO 3166-1 alpha-2 codes where the method is ON BY DEFAULT.
// The administrator can enable any other method and add custom ones. Brand names are not translated.
// Sources and confidence notes: docs/PAYMENT-METHODS.md (last reviewed 2026-12-20). Corrections welcome via pull request.

/** Always available everywhere (their labels are translated in the UI). */
export const BASE_METHODS = ['cash', 'bank_transfer'];
export const BUILTIN = { cash: { kind: 'cash' }, bank_transfer: { kind: 'bank' }, other: { kind: 'other' } };

const EU_REVOLUT = ['GB', 'IE', 'ES', 'FR', 'DE', 'IT', 'NL', 'BE', 'PT', 'PL', 'RO', 'HU', 'CZ', 'SK', 'SE', 'DK', 'FI', 'NO', 'AT', 'GR', 'LT', 'LV', 'EE', 'BG', 'HR', 'CY', 'LU', 'MT', 'SI', 'IS', 'LI', 'CH', 'AU', 'US', 'SG', 'JP'];
const PAYPAL = ['US', 'CA', 'GB', 'IE', 'DE', 'FR', 'ES', 'IT', 'NL', 'BE', 'AT', 'AU', 'NZ', 'PL', 'PT', 'CH', 'SE', 'DK', 'NO', 'FI', 'MX', 'BR', 'IL', 'SG', 'HK'];

export const METHODS = [
  // Europe
  { id: 'bizum', name: 'Bizum', countries: ['ES'] },
  { id: 'mbway', name: 'MB WAY', countries: ['PT'] },
  { id: 'wero', name: 'Wero', countries: ['DE', 'FR', 'BE', 'LU', 'NL'] },
  { id: 'ideal', name: 'iDEAL', countries: ['NL'] },
  { id: 'tikkie', name: 'Tikkie', countries: ['NL'] },
  { id: 'payconiq', name: 'Payconiq', countries: ['BE', 'LU'] },
  { id: 'lydia', name: 'Lydia / Sumeria', countries: ['FR'] },
  { id: 'paylib', name: 'Paylib', countries: ['FR'] },
  { id: 'satispay', name: 'Satispay', countries: ['IT', 'LU'] },
  { id: 'bancomatpay', name: 'Bancomat Pay', countries: ['IT'] },
  { id: 'blik', name: 'BLIK', countries: ['PL'] },
  { id: 'twint', name: 'TWINT', countries: ['CH'] },
  { id: 'swish', name: 'Swish', countries: ['SE'] },
  { id: 'vipps', name: 'Vipps', countries: ['NO', 'SE'] },
  { id: 'mobilepay', name: 'MobilePay', countries: ['DK', 'FI'] },
  { id: 'iris', name: 'IRIS', countries: ['GR', 'CY'] },
  { id: 'monzo', name: 'Monzo', countries: ['GB'] },
  { id: 'revolut', name: 'Revolut', countries: EU_REVOLUT },
  { id: 'sbp', name: 'SBP (Faster Payments System)', countries: ['RU'] },
  { id: 'kaspi', name: 'Kaspi', countries: ['KZ'] },
  // Americas
  { id: 'venmo', name: 'Venmo', countries: ['US'] },
  { id: 'zelle', name: 'Zelle', countries: ['US'] },
  { id: 'cashapp', name: 'Cash App', countries: ['US', 'GB'] },
  { id: 'applecash', name: 'Apple Cash', countries: ['US'] },
  { id: 'interac', name: 'Interac e-Transfer', countries: ['CA'] },
  { id: 'spei', name: 'SPEI', countries: ['MX'] },
  { id: 'mercadopago', name: 'Mercado Pago', countries: ['AR', 'BR', 'MX', 'CL', 'CO', 'PE', 'UY'] },
  { id: 'pix', name: 'Pix', countries: ['BR'] },
  { id: 'picpay', name: 'PicPay', countries: ['BR'] },
  { id: 'nequi', name: 'Nequi', countries: ['CO'] },
  { id: 'daviplata', name: 'Daviplata', countries: ['CO'] },
  { id: 'breb', name: 'Bre-B', countries: ['CO'] },
  { id: 'yape', name: 'Yape', countries: ['PE'] },
  { id: 'plin', name: 'Plin', countries: ['PE'] },
  // Asia-Pacific
  { id: 'upi', name: 'UPI', countries: ['IN'] },
  { id: 'gcash', name: 'GCash', countries: ['PH'] },
  { id: 'maya', name: 'Maya', countries: ['PH'] },
  { id: 'promptpay', name: 'PromptPay', countries: ['TH'] },
  { id: 'paynow', name: 'PayNow', countries: ['SG'] },
  { id: 'duitnow', name: 'DuitNow', countries: ['MY'] },
  { id: 'tng', name: "Touch 'n Go eWallet", countries: ['MY'] },
  { id: 'qris', name: 'QRIS', countries: ['ID'] },
  { id: 'gopay', name: 'GoPay', countries: ['ID'] },
  { id: 'ovo', name: 'OVO', countries: ['ID'] },
  { id: 'dana', name: 'DANA', countries: ['ID'] },
  { id: 'momo', name: 'MoMo', countries: ['VN'] },
  { id: 'zalopay', name: 'ZaloPay', countries: ['VN'] },
  { id: 'alipay', name: 'Alipay', countries: ['CN'] },
  { id: 'wechatpay', name: 'WeChat Pay', countries: ['CN'] },
  { id: 'fps', name: 'FPS', countries: ['HK'] },
  { id: 'payme', name: 'PayMe', countries: ['HK'] },
  { id: 'paypay', name: 'PayPay', countries: ['JP'] },
  { id: 'kakaopay', name: 'KakaoPay', countries: ['KR'] },
  { id: 'toss', name: 'Toss', countries: ['KR'] },
  { id: 'payid', name: 'PayID', countries: ['AU'] },
  { id: 'bkash', name: 'bKash', countries: ['BD'] },
  { id: 'nagad', name: 'Nagad', countries: ['BD'] },
  { id: 'easypaisa', name: 'Easypaisa', countries: ['PK'] },
  { id: 'jazzcash', name: 'JazzCash', countries: ['PK'] },
  // Middle East & Africa
  { id: 'bit', name: 'Bit', countries: ['IL'] },
  { id: 'paybox', name: 'PayBox', countries: ['IL'] },
  { id: 'stcpay', name: 'STC Pay', countries: ['SA'] },
  { id: 'instapay', name: 'InstaPay', countries: ['EG'] },
  { id: 'vodafonecash', name: 'Vodafone Cash', countries: ['EG'] },
  { id: 'mpesa', name: 'M-Pesa', countries: ['KE', 'TZ', 'MZ', 'LS', 'GH', 'EG', 'ET', 'CD'] },
  { id: 'mtnmomo', name: 'MTN MoMo', countries: ['GH', 'UG', 'RW', 'CM', 'CI', 'ZM'] },
  { id: 'airtelmoney', name: 'Airtel Money', countries: ['UG', 'TZ', 'ZM', 'KE', 'MW'] },
  { id: 'orangemoney', name: 'Orange Money', countries: ['SN', 'CI', 'ML', 'CM', 'BF', 'MG'] },
  { id: 'wave', name: 'Wave', countries: ['SN', 'CI', 'ML', 'BF', 'UG'] },
  { id: 'opay', name: 'OPay', countries: ['NG'] },
  { id: 'palmpay', name: 'PalmPay', countries: ['NG'] },
  { id: 'snapscan', name: 'SnapScan', countries: ['ZA'] },
  { id: 'zapper', name: 'Zapper', countries: ['ZA'] },
  // Global
  { id: 'paypal', name: 'PayPal', countries: PAYPAL },
  { id: 'wise', name: 'Wise', countries: [] },
];
const BY_ID = new Map(METHODS.map((m) => [m.id, m]));
export const methodById = (id) => BY_ID.get(id);

/** Methods ON BY DEFAULT for a country: the universal ones plus those used locally. */
export function defaultMethodsFor(country) {
  const c = String(country || '').toUpperCase();
  return [...BASE_METHODS, ...METHODS.filter((m) => m.countries.includes(c)).map((m) => m.id), 'other'];
}

/**
 * Resolves the effective list. `cfg` = { country, enabled: string[]|null, custom: [{id, name}] }.
 * enabled === null → automatic (country defaults). Returns [{ id, name?, kind, custom? }].
 */
export function effectiveMethods(cfg = {}) {
  const ids = cfg.enabled ?? defaultMethodsFor(cfg.country);
  const custom = new Map((cfg.custom || []).map((m) => [m.id, m]));
  const out = [];
  for (const id of ids) {
    if (custom.has(id)) out.push({ id, name: custom.get(id).name, kind: 'custom', custom: true });
    else if (BUILTIN[id]) out.push({ id, kind: BUILTIN[id].kind });
    else if (BY_ID.has(id)) out.push({ id, name: BY_ID.get(id).name, kind: 'app' });
  }
  return out;
}
export const isKnownMethod = (id, cfg = {}) => !!BUILTIN[id] || BY_ID.has(id) || (cfg.custom || []).some((m) => m.id === id);
