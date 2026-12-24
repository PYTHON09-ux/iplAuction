/* Calls for the broadcast controller (admin) and the auctioneer portal.
   The viewer page only uses `get`, which is public. */

/* keep this the same address as BASE in utils/api.js */
const API = 'https://iplauction-production-ee83.up.railway.app/api';
const BASE = `${API}/broadcast`;
const enc = encodeURIComponent;

const adminHeaders = () => {
  try {
    const v = localStorage.getItem('ca_token');          // the admin login token, as saved by utils/api.js
    if (v) return { Authorization: `Bearer ${v}` };
  } catch (e) { /* storage blocked */ }
  return {};
};
const auctioneerHeaders = (key) => ({ Authorization: `Bearer ${key}` });

/* never reload the page on a 401 here: the admin login and the auctioneer desk handle that themselves */
const handle = async (res) => {
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    const e = new Error(err.error || 'Request failed');
    e.status = res.status;
    throw e;
  }
  return res.json();
};

const call = (method, url, body, headers = {}) => fetch(`${BASE}${url}`, {
  method,
  headers: { 'Content-Type': 'application/json', ...headers },
  body: body === undefined ? undefined : JSON.stringify(body),
}).then(handle);

export const broadcastApi = {
  /* public: what is pinned on the big screen */
  get: (token) => call('GET', `/${enc(token)}`),

  /* admin */
  adminGet: (token) => call('GET', `/${enc(token)}/admin`, undefined, adminHeaders()),
  update: (token, patch) => call('PUT', `/${enc(token)}`, patch, adminHeaders()),
  newCode: (token) => call('POST', `/${enc(token)}/auctioneer-code`, {}, adminHeaders()),

  /* auctioneer */
  auctioneerLogin: (code) => call('POST', '/auctioneer/login', { code }),
  auctioneerState: (token, key) => call('GET', `/${enc(token)}/auctioneer`, undefined, auctioneerHeaders(key)),
  setOut: (token, key, body) => call('PUT', `/${enc(token)}/auctioneer/out`, body, auctioneerHeaders(key)),
};