/* Builds a print-ready report of players and opens the browser's "Save as PDF".
   Done with a normal HTML page (not a PDF library) so Marathi / Hindi names, the rupee sign and
   player photos all print correctly, and nothing extra has to be installed.
   Private contact details (mobile, email) are NOT printed here; they are only in the registration export.

   NEW: buildPlayersReport / showPlayersReport take two optional extra arguments
        (options, teams). Players marked "not in the auction" (inAuction === false) are never part of the
        main list; they are printed in their own section when asked for. */

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => (n === null || n === undefined || n === '' ? '-' : `₹${Number(n).toLocaleString('en-IN')}`);
const initials = (n = '') => n.split(' ').map(w => w[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();
const thumb = (url) => (url && url.includes('/upload/') ? url.replace('/upload/', '/upload/w_120,h_120,c_fill,g_face,q_auto/') : url);

/* ───────────── options ───────────── */

export const DEFAULT_REPORT_OPTIONS = {
  status: { Sold: true, Unsold: true, Available: true },
  categories: { Batsman: true, Bowler: true, 'All-Rounder': true },   // wicket-keepers count as Batsman
  sort: 'default',            // 'default' | 'priceDesc' | 'priceAsc' | 'name'
  groupBy: 'none',            // 'none' | 'team' | 'category'
  columns: { photo: true, role: true, style: true, age: true, jersey: true, stats: true, base: true, status: true },
  extras: { owners: false, icons: false, marked: false },   // people who are not in the auction
};

export const mergeReportOptions = (o = {}) => {
  const d = DEFAULT_REPORT_OPTIONS;
  return {
    ...d, ...o,
    status: { ...d.status, ...o.status },
    categories: { ...d.categories, ...o.categories },
    columns: { ...d.columns, ...o.columns },
    extras: { ...d.extras, ...o.extras },
  };
};

// wicket-keepers are printed under Batsman
export const categoryOf = (p) => (p.role === 'Bowler' ? 'Bowler' : p.role === 'All-Rounder' ? 'All-Rounder' : 'Batsman');
const statusOf = (p) => (p.status === 'Sold' || p.status === 'Unsold' ? p.status : 'Available');
const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''));
const priceOf = (p) => (p.soldPrice === null || p.soldPrice === undefined || p.soldPrice === '' ? null : Number(p.soldPrice));

export function selectRows(rows, o) {
  const out = rows.filter(p => p.inAuction !== false && o.status[statusOf(p)] && o.categories[categoryOf(p)]);
  if (o.sort === 'name') out.sort(byName);
  else if (o.sort === 'priceDesc' || o.sort === 'priceAsc') {
    const dir = o.sort === 'priceDesc' ? -1 : 1;
    out.sort((a, b) => {
      const pa = priceOf(a), pb = priceOf(b);
      if (pa === null && pb === null) return byName(a, b);
      if (pa === null) return 1;            // players without a sold price always go last
      if (pb === null) return -1;
      return (pa - pb) * dir || byName(a, b);
    });
  }
  return out;
}

export function describeReportOptions(o) {
  const parts = [];
  const on = (obj) => Object.keys(obj).filter(k => obj[k]);
  if (on(o.status).length < 3) parts.push(on(o.status).join(', ') || 'no players');
  if (on(o.categories).length < 3) parts.push(on(o.categories).join(', '));
  parts.push(...[{ priceDesc: 'price high to low', priceAsc: 'price low to high', name: 'name A-Z' }[o.sort]].filter(Boolean));
  if (o.groupBy === 'team') parts.push('grouped by team');
  if (o.groupBy === 'category') parts.push('grouped by category');
  return parts.join(' · ');
}

/* ───────────── pieces ───────────── */

const CSS = `
@page { size: A4 landscape; margin: 9mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: 'Segoe UI', 'Noto Sans', 'Noto Sans Devanagari', 'Nirmala UI', Arial, sans-serif; font-size: 8.5pt; color: #0b1b4d; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.bar { position: sticky; top: 0; z-index: 5; display: flex; gap: 12px; align-items: center; padding: 10px 14px; background: #0b1b4d; color: #fff; font-size: 13px; }
.bar button { padding: 8px 16px; border: 0; border-radius: 8px; background: #f59e0b; color: #1a1203; font-weight: 700; cursor: pointer; font-size: 13px; }
.sheet { padding: 6px 2px; }
h1 { margin: 0; font-size: 17pt; }
h2 { margin: 14px 0 4px; font-size: 12pt; }
.sub { margin: 2px 0 8px; color: #566790; }
.sum { display: flex; gap: 8px; margin-bottom: 8px; flex-wrap: wrap; }
.sum span { padding: 3px 10px; border-radius: 99px; background: #eef2fb; font-weight: 600; }
table { width: 100%; border-collapse: collapse; }
thead { display: table-header-group; }
th { text-align: left; background: #0b1b4d; color: #fff; padding: 5px 5px; font-size: 7.5pt; font-weight: 700; }
td { padding: 4px 5px; border-bottom: 1px solid #dde4f1; vertical-align: middle; overflow-wrap: anywhere; line-height: 1.3; }
tr { break-inside: avoid; page-break-inside: avoid; }
tbody tr:nth-child(even) td { background: #f6f8fc; }
tr.grp { break-after: avoid; }
tr.grp td { background: #dde4f1 !important; font-weight: 700; font-size: 9.5pt; padding: 6px 5px; }
.pl { display: flex; align-items: center; gap: 6px; }
.pl img, .pl .ph { width: 30px; height: 30px; border-radius: 50%; object-fit: cover; flex: none; }
.pl .ph { background: #dde4f1; display: grid; place-items: center; font-weight: 700; font-size: 8pt; }
.pl b { display: block; font-size: 9pt; }
.muted { color: #566790; }
.sold { color: #0f8a5f; font-weight: 700; }
.unsold { color: #c81e3a; font-weight: 700; }
.empty { padding: 20px 0; color: #566790; }
@media print { .bar { display: none; } }
`;

const person = (name, url) => (name || url
  ? `<div class="pl">${url ? `<img src="${esc(thumb(url))}" alt="">` : `<div class="ph">${esc(initials(name))}</div>`}<div><b>${esc(name || '-')}</b></div></div>`
  : '<span class="muted">-</span>');

function buildColumns(o) {
  const c = o.columns;
  const showTeamInStatus = o.groupBy !== 'team';
  const cols = [
    { th: '#', td: (p, i) => i + 1 },
    { th: 'Player', td: (p) => (c.photo ? person(p.name, p.imageUrl) : `<b>${esc(p.name)}</b>`) },
  ];
  if (c.role) cols.push({ th: 'Role', td: (p) => esc(p.role) });
  if (c.style) cols.push({ th: 'Bat / Bowl', td: (p) => `${esc(p.battingStyle || '-')}<br><span class="muted">${esc(p.bowlingStyle || '-')}</span>` });
  if (c.age) cols.push({ th: 'Age', td: (p) => `${esc(p.age ?? '-')}<br><span class="muted">${esc(p.nationality || '')}</span>` });
  if (c.jersey) cols.push({ th: 'Jersey', td: (p) => `${p.jerseyNumber != null && p.jerseyNumber !== '' ? `#${esc(p.jerseyNumber)}` : '-'}<br><span class="muted">${esc(p.jerseySize || '-')}</span>` });
  if (c.stats) cols.push({ th: 'Stats', td: (p) => { const st = p.stats || {}; return `M ${esc(st.matches ?? 0)} · R ${esc(st.runs ?? 0)}<br>W ${esc(st.wickets ?? 0)} · Avg ${esc(st.average ?? 0)}`; } });
  if (c.base) cols.push({ th: 'Base', td: (p) => esc(money(p.basePrice)) });
  if (c.status) {
    cols.push({
      th: 'Status',
      td: (p) => (p.status === 'Sold'
        ? `<span class="sold">Sold ${esc(money(p.soldPrice))}</span>${showTeamInStatus ? `<br><span class="muted">${esc(p.team?.name || '')}</span>` : ''}`
        : `<span class="${p.status === 'Unsold' ? 'unsold' : 'muted'}">${esc(p.status)}</span>`),
    });
  }
  return cols;
}

function makeGroups(rows, groupBy) {
  if (groupBy === 'team') {
    const map = new Map();
    rows.forEach(p => { const k = p.team?.name || ''; if (!map.has(k)) map.set(k, []); map.get(k).push(p); });
    return [...map.entries()]
      .sort(([a], [b]) => (a === '') - (b === '') || a.localeCompare(b))   // players without a team last
      .map(([k, items]) => ({ title: k || 'Not in a team', items, spentLabel: 'spent' }));
  }
  if (groupBy === 'category') {
    return ['Batsman', 'Bowler', 'All-Rounder']
      .map(k => ({ title: k, items: rows.filter(p => categoryOf(p) === k), spentLabel: 'sold for' }))
      .filter(g => g.items.length);
  }
  return [{ title: '', items: rows }];
}

function playersTable(rows, o) {
  const cols = buildColumns(o);
  const body = makeGroups(rows, o.groupBy).map(g => {
    const total = g.items.reduce((s, p) => s + (priceOf(p) || 0), 0);
    const head = g.title
      ? `<tr class="grp"><td colspan="${cols.length}">${esc(g.title)} · ${g.items.length} player${g.items.length === 1 ? '' : 's'}${total ? ` · ${esc(money(total))} ${g.spentLabel}` : ''}</td></tr>`
      : '';
    return head + g.items.map((p, i) => `<tr>${cols.map(c => `<td>${c.td(p, i)}</td>`).join('')}</tr>`).join('');
  }).join('');
  return `<table><thead><tr>${cols.map(c => `<th>${c.th}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`;
}

// owners and icon players: people who are part of a team but not in the player auction
function peopleSection(teams, ex) {
  const list = teams.filter(t => (ex.owners && (t.owner || t.ownerImage)) || (ex.icons && (t.iconPlayerName || t.iconPlayerImage)));
  if (!list.length) return '';
  const title = ex.owners && ex.icons ? 'Team owners & icon players' : ex.owners ? 'Team owners' : 'Icon players';
  const head = `<th>#</th><th>Team</th>${ex.owners ? '<th>Owner</th>' : ''}${ex.icons ? '<th>Icon player</th>' : ''}`;
  const body = list.map((t, i) => `<tr><td>${i + 1}</td><td><b>${esc(t.name)}</b>${t.shortName ? `<br><span class="muted">${esc(t.shortName)}</span>` : ''}</td>${ex.owners ? `<td>${person(t.owner, t.ownerImage)}</td>` : ''}${ex.icons ? `<td>${person(t.iconPlayerName, t.iconPlayerImage)}</td>` : ''}</tr>`).join('');
  return `<h2>${title} <span class="muted" style="font-weight:400;font-size:9pt">(not part of the auction)</span></h2><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

// players the admin marked "icon / owner" on the Players page (inAuction === false)
function markedSection(allRows, o) {
  if (!o.extras.marked) return '';
  const list = allRows.filter(p => p.inAuction === false && o.categories[categoryOf(p)]).sort(byName);
  if (!list.length) return '';
  const c = o.columns;
  const cols = [
    { th: '#', td: (p, i) => i + 1 },
    { th: 'Player', td: (p) => (c.photo ? person(p.name, p.imageUrl) : `<b>${esc(p.name)}</b>`) },
  ];
  if (c.role) cols.push({ th: 'Role', td: (p) => esc(p.role) });
  if (c.style) cols.push({ th: 'Bat / Bowl', td: (p) => `${esc(p.battingStyle || '-')}<br><span class="muted">${esc(p.bowlingStyle || '-')}</span>` });
  if (c.age) cols.push({ th: 'Age', td: (p) => `${esc(p.age ?? '-')}<br><span class="muted">${esc(p.nationality || '')}</span>` });
  if (c.jersey) cols.push({ th: 'Jersey', td: (p) => `${p.jerseyNumber != null && p.jerseyNumber !== '' ? `#${esc(p.jerseyNumber)}` : '-'}<br><span class="muted">${esc(p.jerseySize || '-')}</span>` });
  return `<h2>Icon / owner players <span class="muted" style="font-weight:400;font-size:9pt">(not part of the auction)</span></h2><table><thead><tr>${cols.map(x => `<th>${x.th}</th>`).join('')}</tr></thead><tbody>${list.map((p, i) => `<tr>${cols.map(x => `<td>${x.td(p, i)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

/* ───────────── the report ───────────── */

export function buildPlayersReport(allRows, meta = {}, opts = {}, teams = []) {
  const o = mergeReportOptions(opts);
  const rows = selectRows(allRows, o);
  const sold = rows.filter(r => r.status === 'Sold').length;
  const unsold = rows.filter(r => r.status === 'Unsold').length;
  const available = rows.filter(r => r.status === 'Available').length;
  const soldTotal = rows.reduce((s, p) => s + (p.status === 'Sold' ? (priceOf(p) || 0) : 0), 0);
  const filters = meta.filters || describeReportOptions(o);
  const people = peopleSection(teams, o.extras) + markedSection(allRows, o);
  const showPlayers = rows.length > 0 || !people;

  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(meta.title || 'Players')}</title><style>${CSS}</style></head><body>
<div class="bar"><button onclick="window.print()">Save as PDF / Print</button><span>In the print window, set the destination to “Save as PDF”.</span></div>
<div class="sheet">
  <h1>${esc(meta.title || 'Players')}</h1>
  <div class="sub">${esc(meta.subtitle || '')}${meta.subtitle ? ' · ' : ''}Generated ${esc(new Date().toLocaleString())}</div>
  <div class="sum"><span>${rows.length} players</span><span>${sold} sold</span><span>${unsold} unsold</span><span>${available} available</span>${soldTotal ? `<span>${esc(money(soldTotal))} total sold value</span>` : ''}${filters ? `<span>Filter: ${esc(filters)}</span>` : ''}</div>
  ${showPlayers ? (rows.length ? playersTable(rows, o) : '<div class="empty">No players match the selected filters.</div>') : ''}
  ${people}
</div>
<script>addEventListener('load',function(){setTimeout(function(){print()},400)})</script>
</body></html>`;
}

/* win must be opened inside the click handler (before any await) so pop-up blockers allow it */
export function showPlayersReport(win, rows, meta, opts, teams) {
  win.document.open();
  win.document.write(buildPlayersReport(rows, meta, opts, teams));
  win.document.close();
}