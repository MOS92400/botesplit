import path from 'node:path';

const bool = (v, d) => (v === undefined || v === '' ? d : ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase()));

export const config = {
  port: Number(process.env.PORT) || 3000,
  dataDir: path.resolve(process.env.DATA_DIR || 'data'),
  /** Public URL (https://…). Defines the WebAuthn origin, the OIDC URLs and whether cookies are `Secure`. */
  appUrl: (process.env.APP_URL || '').replace(/\/$/, ''),
  /** Trust X-Forwarded-* (only if a trusted reverse proxy sits in front). */
  trustProxy: bool(process.env.TRUST_PROXY, false),
  logLevel: process.env.LOG_LEVEL || 'info',
  vapidSubject: process.env.VAPID_SUBJECT || 'mailto:admin@example.invalid',
  secretKey: process.env.BOTESPLIT_SECRET_KEY || '', // 32 bytes, base64; generated in DATA_DIR if missing
  adminUser: process.env.ADMIN_USER || '',
  adminPassword: process.env.ADMIN_PASSWORD || '',
  /** Allowed push-service hosts (SSRF mitigation: the endpoint is supplied by the client). */
  pushHosts: (process.env.PUSH_HOSTS || 'fcm.googleapis.com,.push.services.mozilla.com,.push.apple.com,.notify.windows.com,.googleapis.com').split(',').map((s) => s.trim()).filter(Boolean),
  receiptMaxBytes: Number(process.env.RECEIPT_MAX_BYTES) || 6 * 1024 * 1024,
  sessionAbsoluteDays: 30,
  sessionIdleDays: 14,
};
export const isSecureDeployment = config.appUrl.startsWith('https://');
