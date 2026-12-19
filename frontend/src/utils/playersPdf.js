/* Registration report: one row per player, one column for every enabled field of the registration form
   (this is where mobile and email are printed). Same look as the Players page report.
   If a value was changed after registering, the original is shown below it as "was ...".
   Pages are drawn in the browser so Marathi (Devanagari) text prints correctly. */

const LIBS = [
  ['jspdf', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', () => window.jspdf?.jsPDF],
  ['html2canvas', 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js', () => window.html2canvas],
];
const FONT_HREF = 'https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600;700&family=Inter:wght@400;600;700&display=swap';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const has = (v) => v !== undefined && v !== null && String(v).trim() !== '';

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

/* same colours, header row, chips and zebra rows as the Players page report */
const CSS = `
.pdfpage,.pdfpage *{box-sizing:border-box}
.pdfpage{position:relative;width:1123px;height:794px;overflow:hidden;background:#fff;color:#0b1b4d;padding:34px 34px 44px;font-family:'Segoe UI','Inter','Noto Sans Devanagari','Nirmala UI',Arial,sans-serif;font-size:11px}
.pdfpage h1{margin:0;font-size:23px;line-height:1.4;font-weight:700}
.sub{margin:2px 0 10px;color:#566790;font-size:11px;line-height:1.5}
.sum{display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap}
.sum span{padding:3px 10px;border-radius:99px;background:#eef2fb;font-weight:600;font-size:11px}
.warn{margin-bottom:10px;padding:4px 8px;border-left:3px solid #c81e3a;background:#fdecef;color:#8a1428;font-size:10px;line-height:1.5}
.slim{display:flex;justify-content:space-between;padding-bottom:6px;margin-bottom:10px;border-bottom:1px solid #dde4f1;font-size:10px;color:#566790;font-weight:600}
table{width:100%;border-collapse:collapse;table-layout:fixed}
th{text-align:left;background:#0b1b4d;color:#fff;padding:6px 5px;font-weight:700;line-height:1.4;overflow-wrap:anywhere}
td{padding:5px;border-bottom:1px solid #dde4f1;vertical-align:middle;overflow-wrap:anywhere;line-height:1.45}
tbody tr:nth-child(even) td{background:#f6f8fc}
.cn{width:28px}
.nm{font-weight:700}
.was{display:block;font-size:8px;color:#b45309;font-weight:600}
.pend{display:block;font-size:8px;color:#566790;font-weight:700}
.mut{color:#9aa6c4}
.pf{position:absolute;left:34px;right:34px;bottom:16px;display:flex;justify-content:space-between;font-size:9px;color:#8793b3}
.empty{padding:40px 0;text-align:center;color:#566790}
`;

const DEFAULT_FIELDS = [
  ['name', 'Full name', true], ['mobile', 'Mobile number', true], ['email', 'Email', true], ['role', 'Playing role', true],
  ['battingStyle', 'Batting', true], ['bowlingStyle', 'Bowling', true], ['age', 'Age', true],
  ['jerseyNumber', 'Jersey number', true], ['nationality', 'Nationality', true],
].map(([key, label, builtin]) => ({ key, label, builtin }));

const fieldsOf = (data) => (data.fields && data.fields.length ? data.fields : DEFAULT_FIELDS);
const sizeFor = (n) => (n <= 8 ? 11 : n <= 11 ? 10 : n <= 14 ? 9 : 8);

/* current value and the value given at registration, for one form field */
function valuesFor(p, f) {
  const r = p.registration;
  const regAns = (r?.answers || []).find(a => a.key === f.key)?.value;
  if (f.builtin) {
    if (f.key === 'mobile' || f.key === 'email') return { cur: r?.[f.key], orig: undefined };
    if (f.key === 'name' || f.key === 'role') return { cur: p[f.key], orig: undefined };
    return { cur: p[f.key], orig: r?.[f.key] };
  }
  const now = (p.answers || []).find(a => a.key === f.key)?.value;
  return has(now) ? { cur: now, orig: regAns } : { cur: regAns, orig: undefined };
}

function cellHtml(p, f) {
  const { cur, orig } = valuesFor(p, f);
  if (!has(cur)) return '<span class="mut">-</span>';
  const differs = has(orig) && String(orig) !== String(cur);
  return `${esc(cur)}${differs ? `<span class="was">was ${esc(orig)}</span>` : ''}`;
}

function rowHtml(p, n, fields) {
  const pending = p.status === 'Pending approval';
  return `<tr><td>${n}</td>${fields.map(f => {
    const extra = f.key === 'name' && pending ? '<span class="pend">Waiting for approval</span>' : '';
    return `<td${f.key === 'name' ? ' class="nm"' : ''}>${cellHtml(p, f)}${extra}</td>`;
  }).join('')}</tr>`;
}

const theadHtml = (fields) => `<thead><tr><th class="cn">#</th>${fields.map(f => `<th>${esc(f.label)}</th>`).join('')}</tr></thead>`;
const tableOpen = (fields) => `<table style="font-size:${sizeFor(fields.length)}px">`;

function headerHtml(data) {
  const pl = data.players;
  const pending = pl.filter(p => p.status === 'Pending approval').length;
  const subtitle = data.event.season ? `Season ${esc(data.event.season)} · ` : '';
  return `<h1>${esc(data.event.name)} - Registrations</h1>
    <div class="sub">${subtitle}Generated ${esc(new Date(data.generatedAt || Date.now()).toLocaleString())}</div>
    <div class="sum"><span>${pl.length} players</span>${pending ? `<span>${pending} waiting for approval</span>` : ''}</div>
    <div class="warn">Confidential: contains mobile numbers and emails. For organisers only. "was" shows the value given at registration when the player changed it later.</div>`;
}
const slimHtml = (data) => `<div class="slim"><span>${esc(data.event.name)}</span><span>Registrations</span></div>`;

function imagesReady(el) {
  const waits = [...el.querySelectorAll('img')].map(img => (img.complete ? null : new Promise(r => { img.onload = img.onerror = r; })));
  return Promise.race([Promise.all(waits), new Promise(r => setTimeout(r, 8000))]);
}

/* download the PDF */
export async function exportPlayersPdf(data, onProgress) {
  await loadLibs();
  await loadFonts();
  const { jsPDF } = window.jspdf;
  const fields = fieldsOf(data);

  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-10000px;top:0;pointer-events:none;';
  host.innerHTML = `<style>${CSS}</style><div class="pdfpage"></div>`;
  document.body.appendChild(host);
  const page = host.querySelector('.pdfpage');

  try {
    // 1. split the rows over pages by measuring them
    const pages = [];
    let body;
    const start = (first) => {
      page.innerHTML = `${first ? headerHtml(data) : slimHtml(data)}${tableOpen(fields)}${theadHtml(fields)}<tbody></tbody></table><div class="pf"><span>${esc(data.event.name)}</span><span>Page __P__ of __N__</span></div>`;
      body = page.querySelector('tbody');
    };
    start(true);
    if (!data.players.length) page.querySelector('table').insertAdjacentHTML('afterend', '<div class="empty">There are no players in this auction yet.</div>');
    data.players.forEach((p, i) => {
      body.insertAdjacentHTML('beforeend', rowHtml(p, i + 1, fields));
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
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
    for (let i = 0; i < pages.length; i++) {
      page.innerHTML = pages[i].replace(/__P__/g, i + 1).replace(/__N__/g, pages.length);
      await imagesReady(page);
      const canvas = await window.html2canvas(page, { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false });
      if (i) pdf.addPage();
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 297, 210);
      onProgress?.(i + 1, pages.length);
      await new Promise(r => setTimeout(r));
    }
    const slug = String(data.event.name || 'auction').toLowerCase().replace(/[^a-z0-9\u0900-\u097F]+/gi, '-').replace(/^-|-$/g, '') || 'auction';
    pdf.save(`${slug}-registrations-${new Date().toISOString().slice(0, 10)}.pdf`);
    return pages.length;
  } finally {
    host.remove();
  }
}

/* fallback when the PDF tools cannot be loaded: a printable page, choose "Save as PDF" in the print window */
export function printPlayersReport(data) {
  const w = window.open('', '_blank');
  if (!w) throw new Error('Allow pop-ups for this site to print the report');
  const fields = fieldsOf(data);
  const rows = data.players.map((p, i) => rowHtml(p, i + 1, fields)).join('');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(data.event.name)} registrations</title>
    <link rel="stylesheet" href="${FONT_HREF}"><style>${CSS}
    .pdfpage{width:auto!important;height:auto!important;overflow:visible!important;padding:0!important}
    thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}
    @page{size:A4 landscape;margin:9mm}body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head>
    <body><div class="pdfpage">${headerHtml(data)}${tableOpen(fields)}${theadHtml(fields)}<tbody>${rows}</tbody></table></div></body></html>`);
  w.document.close();
  setTimeout(() => w.print(), 1200);
}