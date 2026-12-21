/* Which screen an address belongs to. Anything the app does not know is "notfound" (the 404 page),
   instead of falling through to the admin login.

     /                        admin (login)
     /viewer/<TOKEN>          live viewer, team portal (TEAMPORT) or a registration link
     anything else            404

   An installed app (home screen icon) opens "/" . On a phone that has no admin login but has opened
   a viewer / team portal page before, "/" goes straight back to that page, so a team's icon opens the team portal. */
export const LAST_PUBLIC = 'last_public_path';
const VIEWER = /^\/viewer\/([A-Za-z0-9-]+)$/;

const clean = (p) => { const t = String(p || '/').replace(/\/{2,}/g, '/'); return t.length > 1 ? t.replace(/\/+$/, '') : t; };

export function resolveRoute({ pathname, standalone = false, lastPublicPath = null, hasAdminToken = false }) {
  const path = clean(pathname);
  const m = path.match(VIEWER);
  if (m) return { type: 'viewer', token: m[1].toUpperCase(), path };
  if (path === '/' || path === '/index.html') {
    const last = lastPublicPath ? clean(lastPublicPath) : '';
    if (standalone && !hasAdminToken && VIEWER.test(last)) return { type: 'redirect', to: last };
    return { type: 'admin' };
  }
  return { type: 'notfound', path };
}