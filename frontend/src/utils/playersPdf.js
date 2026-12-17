/* PDF report of every player of an auction: the player details and everything the player gave when registering.
   The pages are drawn in the browser, so Marathi (Devanagari) text and photos come out exactly as on screen. */

const LIBS = [
  ['jspdf', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', () => window.jspdf?.jsPDF],
  ['html2canvas', 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js', () => window.html2canvas],
];
const FONT_HREF = 'https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600;700&family=Inter:wght@400;600;700&display=swap';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => (n === null || n === undefined || n === '' ? '' : `₹${Number(n).toLocaleString('en-IN')}`);
const day = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
const initials = (n = '') => n.split(' ').map(w => w[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();
const STATUS_COLOR = { Sold: '#0f9d6a', Unsold: '#c8283c', Available: '#b7791f', 'Pending approval': '#475a85' };

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.async = true;
    s.onload = resolve;
    s.onerror = () => reject(new Error('Could not load the PDF tools. Check the internet connection.'));
    document.head.appendChild(s);
  });
}
async function loadLibs() {
  for (const [, src, ready] of LIBS) if (!ready()) await loadScript(src);
}
async function loadFonts() {
  if (!document.getElementById('pdf-fonts')) {
    const l = document.createElement('link');
    l.id = 'pdf-fonts'; l.rel = 'stylesheet'; l.href = FONT_HREF;
    document.head.appendChild(l);
  }
  try {
    await Promise.all([
      document.fonts.load('400 14px "Noto Sans Devanagari"', 'रोहित'),
      document.fonts.load('700 14px "Noto Sans Devanagari"', 'रोहित'),
      document.fonts.load('400 14px Inter'), document.fonts.load('700 14px Inter'),
    ]);
    await document.fonts.ready;
  } catch (e) { /* the system font is used instead */ }
}

const CSS = `
.pdfpage,.pdfpage *{box-sizing:border-box}
.pdfpage{position:relative;width:794px;height:1123px;overflow:hidden;background:#fff;color:#0b1b4d;padding:30px 32px 46px;font-family:'Inter','Noto Sans Devanagari','Nirmala UI',Arial,sans-serif;font-size:12px}
.hd{display:flex;align-items:center;gap:16px;padding-bottom:12px;margin-bottom:12px;border-bottom:3px solid #e8b84a}
.hd img{max-width:150px;max-height:64px;object-fit:contain}
.hd h1{margin:0;font-size:22px;line-height:1.45;font-weight:700}
.hd p{margin:2px 0 0;color:#51608a;font-size:11px;line-height:1.5}
.sum{display:flex;gap:8px;margin:0 0 6px;flex-wrap:wrap}
.sum span{padding:4px 10px;border-radius:5px;background:#f1f5fc;border:1px solid #dbe3f3;font-size:10.5px;font-weight:600}
.warn{margin:0 0 10px;font-size:9.5px;color:#8793b3}
.slim{display:flex;justify-content:space-between;padding-bottom:8px;margin-bottom:10px;border-bottom:1px solid #dbe3f3;font-size:10px;color:#51608a;font-weight:600}
.pb{display:flex;gap:14px;padding:11px;margin-bottom:9px;border:1px solid #dbe3f3;border-left:4px solid var(--sc,#1e5bd8);border-radius:9px;background:#fff;break-inside:avoid;page-break-inside:avoid}
.ph{position:relative;width:88px;height:112px;flex:none;border-radius:7px;overflow:hidden;background:linear-gradient(160deg,#0f2a6b,#08122e);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:24px}
.ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.pi{flex:1;min-width:0}
.ph1{display:flex;align-items:center;gap:8px;margin-bottom:6px}
.no{font-size:11px;font-weight:700;color:#8793b3}
.nm{font-size:16px;font-weight:700;line-height:1.55;overflow-wrap:anywhere}
.st{margin-left:auto;padding:2px 9px;border-radius:4px;font-size:9.5px;font-weight:700;color:#fff;white-space:nowrap}
.gr{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px 12px}
.c small{display:block;font-size:8.5px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:#7684a6}
.c span{display:block;font-size:11.5px;font-weight:600;line-height:1.5;overflow-wrap:anywhere}
.c.wide{grid-column:1/-1}
.sep{grid-column:1/-1;margin-top:3px;padding-top:5px;border-top:1px dashed #dbe3f3;font-size:8.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#1e5bd8}
.pf{position:absolute;left:32px;right:32px;bottom:18px;display:flex;justify-content:space-between;font-size:9px;color:#8793b3}
.empty{padding:40px 0;text-align:center;color:#51608a}
`;

function cellsFor(p, labels) {
  const c = [];
  const add = (label, value, wide) => { if (value !== undefined && value !== null && String(value).trim() !== '') c.push({ label, value, wide }); };
  add('Role', p.role);
  add('Base price', money(p.basePrice));
  if (p.status === 'Sold') { add('Team', p.team); add('Sold for', money(p.soldPrice)); }
  add('Age', p.age);
  add('Jersey number', p.jerseyNumber);
  add('Batting', p.battingStyle);
  add('Bowling', p.bowlingStyle);
  add('Nationality', p.nationality);
  const s = p.stats || {};
  if (s.matches > 0) add('Matches', s.matches);
  if (s.runs > 0) add('Runs', s.runs);
  if (s.wickets > 0) add('Wickets', s.wickets);
  if (s.average > 0) add('Average', s.average);
  const r = p.registration;
  const reg = [];
  if (r) {
    reg.push({ label: labels.motherName, value: r.motherName || '-' });
    reg.push({ label: labels.mobile, value: r.mobile || '-' });
    reg.push({ label: labels.email, value: r.email || '-' });
    (r.answers || []).forEach(a => reg.push({ label: a.label, value: a.value || '-', wide: String(a.value || '').length > 40 }));
    reg.push({ label: 'Registered on', value: day(r.registeredAt) });
  }
  return { info: c, reg };
}

const cell = (x) => `<div class="c${x.wide ? ' wide' : ''}"><small>${esc(x.label)}</small><span>${esc(x.value)}</span></div>`;

function blockHtml(p, n, labels) {
  const { info, reg } = cellsFor(p, labels);
  const color = STATUS_COLOR[p.status] || '#1e5bd8';
  return `<div class="pb" style="--sc:${color}">
    <div class="ph">${esc(initials(p.name))}${p.imageUrl ? `<img src="${esc(p.imageUrl)}" crossorigin="anonymous" onerror="this.remove()">` : ''}</div>
    <div class="pi">
      <div class="ph1"><span class="no">${n}</span><span class="nm">${esc(p.name)}</span><span class="st" style="background:${color}">${esc(p.status)}</span></div>
      <div class="gr">
        ${info.map(cell).join('')}
        ${p.registration ? `<div class="sep">Registration details</div>${reg.map(cell).join('')}` : `<div class="sep">Registration details</div><div class="c wide"><span>Added by the organiser, no registration form on file</span></div>`}
      </div>
    </div>
  </div>`;
}

function headerHtml(data) {
  const pl = data.players;
  const count = (s) => pl.filter(p => p.status === s).length;
  const parts = [`${pl.length} players`, `${count('Sold')} sold`, `${count('Unsold')} unsold`, `${count('Available')} available`];
  if (count('Pending approval')) parts.push(`${count('Pending approval')} waiting for approval`);
  return `<div class="hd">${data.event.logo ? `<img src="${esc(data.event.logo)}" crossorigin="anonymous" onerror="this.remove()">` : ''}
    <div><h1>${esc(data.event.name)}</h1><p>Players report${data.event.season ? `, season ${esc(data.event.season)}` : ''}. Created on ${esc(day(data.generatedAt))}</p></div></div>
    <div class="sum">${parts.map(t => `<span>${esc(t)}</span>`).join('')}</div>
    <div class="warn">This report contains private contact details of players. Share it only with the organisers.</div>`;
}
const slimHtml = (data) => `<div class="slim"><span>${esc(data.event.name)}</span><span>Players report</span></div>`;

function imagesReady(el) {
  const waits = [...el.querySelectorAll('img')].map(img => (img.complete ? null : new Promise(r => { img.onload = img.onerror = r; })));
  return Promise.race([Promise.all(waits), new Promise(r => setTimeout(r, 8000))]);
}

/* download the PDF */
export async function exportPlayersPdf(data, onProgress) {
  await loadLibs();
  await loadFonts();
  const { jsPDF } = window.jspdf;

  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-10000px;top:0;pointer-events:none;';
  host.innerHTML = `<style>${CSS}</style><div class="pdfpage"></div>`;
  document.body.appendChild(host);
  const page = host.querySelector('.pdfpage');

  try {
    // 1. split the players over pages by measuring them
    const pages = [];
    let body;
    const start = (first) => {
      page.innerHTML = `${first ? headerHtml(data) : slimHtml(data)}<div class="pbody"></div><div class="pf"><span>${esc(data.event.name)}</span><span>Page __P__ of __N__</span></div>`;
      body = page.querySelector('.pbody');
    };
    start(true);
    if (!data.players.length) body.innerHTML = '<div class="empty">There are no players in this auction yet.</div>';
    data.players.forEach((p, i) => {
      body.insertAdjacentHTML('beforeend', blockHtml(p, i + 1, data.labels));
      if (page.scrollHeight > page.clientHeight + 1 && body.children.length > 1) {
        const last = body.lastElementChild;
        last.remove();
        pages.push(page.innerHTML);
        start(false);
        body.appendChild(last);
      }
    });
    pages.push(page.innerHTML);

    // 2. draw every page and put it in the PDF
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    for (let i = 0; i < pages.length; i++) {
      page.innerHTML = pages[i].replace(/__P__/g, i + 1).replace(/__N__/g, pages.length);
      await imagesReady(page);
      const canvas = await window.html2canvas(page, { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false });
      if (i) pdf.addPage();
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 210, 297);
      onProgress?.(i + 1, pages.length);
      await new Promise(r => setTimeout(r));          // lets the browser breathe between pages
    }
    const slug = String(data.event.name || 'auction').toLowerCase().replace(/[^a-z0-9\u0900-\u097F]+/gi, '-').replace(/^-|-$/g, '') || 'auction';
    pdf.save(`${slug}-players-${new Date().toISOString().slice(0, 10)}.pdf`);
    return pages.length;
  } finally {
    host.remove();
  }
}

/* fallback when the PDF tools cannot be loaded: a printable page, choose "Save as PDF" in the print window */
export function printPlayersReport(data) {
  const w = window.open('', '_blank');
  if (!w) throw new Error('Allow pop-ups for this site to print the report');
  const blocks = data.players.map((p, i) => blockHtml(p, i + 1, data.labels)).join('') || '<div class="empty">There are no players in this auction yet.</div>';
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(data.event.name)} players</title>
    <link rel="stylesheet" href="${FONT_HREF}"><style>${CSS}
    .pdfpage{width:auto!important;height:auto!important;overflow:visible!important;padding:0!important}
    @page{size:A4;margin:12mm}body{margin:0}</style></head>
    <body><div class="pdfpage">${headerHtml(data)}${blocks}</div></body></html>`);
  w.document.close();
  setTimeout(() => w.print(), 1200);
}