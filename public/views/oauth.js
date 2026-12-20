// Consent screen shown when an assistant app (ChatGPT, Claude, Grok…) asks to connect. The person must be signed in to BoteSplit.
import { esc, api, guard } from '../ui.js';
import { t } from '../i18n.js';

export async function consentView(params, { shell }) {
  const q = Object.fromEntries(params);
  let info; try { info = await api('GET', `/api/oauth/request?${new URLSearchParams(q)}`); } catch { shell(t('Connect an app'), `<div class="card warn" role="alert">${esc(t('This connection request is not valid. Start it again from the assistant app.'))}</div>`, { back: '#/' }); return; }
  shell(t('Connect an app'), `<div class="card"><h3>${esc(t('{name} wants to connect to your BoteSplit', { name: info.name }))}</h3>
    <p class="muted small">${esc(t('It will go back to {host} after you decide.', { host: info.host }))}</p>
    <ul><li>${esc(t('It can read the groups, communities and balances you take part in.'))}</li><li>${esc(t('It can propose expenses, payments, groups and communities. You confirm each one in BoteSplit.'))}</li><li>${esc(t('It never sees your password and cannot reach the administration area.'))}</li></ul>
    <label class="inline"><input type="checkbox" id="auto"> ${esc(t('Apply its changes without asking me (not recommended)'))}</label>
    <p></p><div class="row"><button class="grow" id="ok">${esc(t('Allow'))}</button><button class="ghost grow" id="no">${esc(t('Cancel'))}</button></div></div>`, { back: '#/' });
  const go = (approve) => guard(async () => { const r = await api('POST', '/api/oauth/consent', { ...q, approve, auto_apply: approve && document.getElementById('auto').checked }); location.href = r.redirect; });
  document.getElementById('ok').onclick = go(true); document.getElementById('no').onclick = go(false);
}
