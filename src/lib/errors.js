import { N_ } from './i18n.js';

/** HTTP error whose `message` is an English natural-language key, translated at response time with the request's language. */
export class HttpError extends Error {
  constructor(status, message, params) { super(message); this.status = status; this.params = params; }
}
export const bad = (m = N_('Invalid request'), params) => new HttpError(400, m, params);
export const unauthorized = (m = N_('Not signed in')) => new HttpError(401, m);
export const forbidden = (m = N_('You do not have permission')) => new HttpError(403, m);
export const notFound = (m = N_('Not found')) => new HttpError(404, m);
export const conflict = (m = N_('Conflict')) => new HttpError(409, m);
