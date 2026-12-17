/* Builds a print-ready report of players and opens the browser's "Save as PDF".
   Done with a normal HTML page (not a PDF library) so Marathi / Hindi names, the rupee sign and
   player photos all print correctly, and nothing extra has to be installed. */

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => (n === null || n === undefined || n === '' ? '-' : `₹${Number(n).toLocaleString('en-IN')}`);
const initials = (n = '') => n.split(' ').map(w => w[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();
const thumb = (url) => (url && url.includes('/upload/') ? url.replace('/upload/', '/upload/w_120,h_120,c_fill,g_face,q_auto/') : url);

const CSS = `
@page { size: A4 landscape; margin: 9mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: 'Segoe UI', 'Noto Sans', 'Noto Sans Devanagari', 'Nirmala UI', Arial, sans-serif; font-size: 8.5pt; color: #0b1b4d; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.bar { position: sticky; top: 0; z-index: 5; display: flex; gap: 12px; align-items: center; padding: 10px 14px; background: #0b1b4d; color: #fff; font-size: 13px; }
.bar button { padding: 8px 16px; border: 0; border-radius: 8px; background: #f59e0b; color: #1a1203; font-weight: 700; cursor: pointer; font-size: 13px; }
.sheet { padding: 6px 2px; }
h1 { margin: 0; font-size: 17pt; }
.sub { margin: 2px 0 8px; color: #566790; }
.sum { display: flex; gap: 8px; margin-bottom: 8px; flex-wrap: wrap; }
.sum span { padding: 3px 10px; border-radius: 99px; background: #eef2fb; font-weight: 600; }
.warn { margin-bottom: 8px; padding: 4px 8px; border-left: 3px solid #c81e3a; background: #fdecef; color: #8a1428; font-size: 7.5pt; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; }
thead { display: table-header-group; }
th { text-align: left; background: #0b1b4d; color: #fff; padding: 5px 5px; font-size: 7.5pt; font-weight: 700; }
td { padding: 4px 5px; border-bottom: 1px solid #dde4f1; vertical-align: middle; overflow-wrap: anywhere; line-height: 1.3; }
tr { break-inside: avoid; page-break-inside: avoid; }
tbody tr:nth-child(even) td { background: #f6f8fc; }
.c-n { width: 3%; } .c-p { width: 17%; } .c-r { width: 8%; } .c-s { width: 9%; } .c-a { width: 7%; }
.c-j { width: 6%; } .c-m { width: 10%; } .c-t { width: 8%; } .c-e { width: 11%; } .c-st { width: 10%; } .c-b { width: 6%; } .c-x { width: 8%; }
.pl { display: flex; align-items: center; gap: 6px; }
.pl img, .pl .ph { width: 30px; height: 30px; border-radius: 50%; object-fit: cover; flex: none; }
.pl .ph { background: #dde4f1; display: grid; place-items: center; font-weight: 700; font-size: 8pt; }
.pl b { display: block; font-size: 9pt; }
.muted { color: #566790; }
.sold { color: #0f8a5f; font-weight: 700; }
.unsold { color: #c81e3a; font-weight: 700; }
@media print { .bar { display: none; } }
`;

function row(p, i) {
  const st = p.stats || {};
  const statusHtml = p.status === 'Sold'
    ? `<span class="sold">Sold ${esc(money(p.soldPrice))}</span><br><span class="muted">${esc(p.team?.name || '')}</span>`
    : `<span class="${p.status === 'Unsold' ? 'unsold' : 'muted'}">${esc(p.status)}</span>`;
  const img = p.imageUrl ? `<img src="${esc(thumb(p.imageUrl))}" alt="">` : `<div class="ph">${esc(initials(p.name))}</div>`;
  return `<tr>
    <td>${i + 1}</td>
    <td><div class="pl">${img}<div><b>${esc(p.name)}</b></div></div></td>
    <td>${esc(p.role)}</td>
    <td>${esc(p.battingStyle || '-')}<br><span class="muted">${esc(p.bowlingStyle || '-')}</span></td>
    <td>${esc(p.age ?? '-')}<br><span class="muted">${esc(p.nationality || '')}</span></td>
    <td>${p.jerseyNumber != null && p.jerseyNumber !== '' ? `#${esc(p.jerseyNumber)}` : '-'}<br><span class="muted">${esc(p.jerseySize || '-')}</span></td>
    <td>${esc(p.motherName || '-')}</td>
    <td>${esc(p.mobile || '-')}</td>
    <td>${esc(p.email || '-')}</td>
    <td>M ${esc(st.matches ?? 0)} · R ${esc(st.runs ?? 0)}<br>W ${esc(st.wickets ?? 0)} · Avg ${esc(st.average ?? 0)}</td>
    <td>${esc(money(p.basePrice))}</td>
    <td>${statusHtml}</td>
  </tr>`;
}

export function buildPlayersReport(rows, meta = {}) {
  const sold = rows.filter(r => r.status === 'Sold').length;
  const unsold = rows.filter(r => r.status === 'Unsold').length;
  const available = rows.filter(r => r.status === 'Available').length;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(meta.title || 'Players')}</title><style>${CSS}</style></head><body>
<div class="bar"><button onclick="window.print()">Save as PDF / Print</button><span>In the print window, set the destination to “Save as PDF”.</span></div>
<div class="sheet">
  <h1>${esc(meta.title || 'Players')}</h1>
  <div class="sub">${esc(meta.subtitle || '')}${meta.subtitle ? ' · ' : ''}Generated ${esc(new Date().toLocaleString())}</div>
  <div class="sum"><span>${rows.length} players</span><span>${sold} sold</span><span>${unsold} unsold</span><span>${available} available</span>${meta.filters ? `<span>Filter: ${esc(meta.filters)}</span>` : ''}</div>
  <div class="warn">Confidential: contains mobile numbers, emails and family details. For organisers only.</div>
  <table>
    <thead><tr>
      <th class="c-n">#</th><th class="c-p">Player</th><th class="c-r">Role</th><th class="c-s">Bat / Bowl</th><th class="c-a">Age</th>
      <th class="c-j">Jersey</th><th class="c-m">Mother's name</th><th class="c-t">Mobile</th><th class="c-e">Email</th>
      <th class="c-st">Stats</th><th class="c-b">Base</th><th class="c-x">Status</th>
    </tr></thead>
    <tbody>${rows.map(row).join('')}</tbody>
  </table>
</div>
<script>addEventListener('load',function(){setTimeout(function(){print()},400)})</script>
</body></html>`;
}

/* win must be opened inside the click handler (before any await) so pop-up blockers allow it */
export function showPlayersReport(win, rows, meta) {
  win.document.open();
  win.document.write(buildPlayersReport(rows, meta));
  win.document.close();
}