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

/* ───────────── choose which fields appear in the report ───────────── */

/* The choice is remembered in this browser as the list of fields that were switched OFF,
   so any field added to the form later is shown by default. */
const STORE_KEY = 'pdf-report-hidden-fields';
const readHidden = () => {
  try { const v = JSON.parse(localStorage.getItem(STORE_KEY)); return Array.isArray(v) ? v : []; } catch (e) { return []; }
};
const saveHidden = (list) => { try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); } catch (e) { /* not saved */ } };
const rememberedFields = (all) => {
  const hidden = readHidden();
  const shown = all.filter(f => !hidden.includes(f.key));
  return shown.length ? shown : all;
};

const PICK_CSS = `
.rpk-overlay{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(3,6,14,.7);font-family:'Segoe UI','Inter','Noto Sans Devanagari','Nirmala UI',Arial,sans-serif}
.rpk-overlay *{box-sizing:border-box}
.rpk{width:100%;max-width:460px;max-height:88vh;display:flex;flex-direction:column;background:#fff;color:#0b1b4d;border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.45);overflow:hidden}
.rpk-h{padding:16px 18px 10px}
.rpk-h b{display:block;font-size:17px;line-height:1.4}
.rpk-h span{display:block;margin-top:2px;font-size:12px;color:#566790;line-height:1.5}
.rpk-tools{display:flex;align-items:center;gap:8px;padding:0 18px 10px}
.rpk-tools button{border:1px solid #dde4f1;background:#f6f8fc;color:#0b1b4d;border-radius:8px;padding:5px 12px;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit}
.rpk-tools button:hover{border-color:#0b1b4d}
.rpk-count{margin-left:auto;font-size:12px;color:#566790;font-weight:600}
.rpk-list{flex:1;overflow-y:auto;padding:4px 18px 10px;display:grid;grid-template-columns:1fr 1fr;gap:6px}
.rpk-item{display:flex;align-items:center;gap:9px;padding:8px 10px;border:1px solid #dde4f1;border-radius:9px;cursor:pointer;font-size:13px;line-height:1.4;min-width:0}
.rpk-item:hover{border-color:#0b1b4d}
.rpk-item input{width:16px;height:16px;flex:none;accent-color:#0b1b4d}
.rpk-item span{min-width:0;overflow-wrap:anywhere}
.rpk-f{display:flex;justify-content:flex-end;gap:8px;padding:12px 18px;border-top:1px solid #dde4f1;background:#f6f8fc}
.rpk-f button{border-radius:9px;padding:9px 18px;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;border:1px solid #dde4f1;background:#fff;color:#0b1b4d}
.rpk-f button.go{background:#0b1b4d;border-color:#0b1b4d;color:#fff}
.rpk-f button:disabled{opacity:.45;cursor:not-allowed}
@media (max-width:420px){.rpk-list{grid-template-columns:1fr}}
`;

/* opens a small dialog; resolves with the chosen field keys, or null when cancelled */
function pickFields(all) {
  return new Promise((resolve) => {
    const hidden = new Set(readHidden());
    const el = document.createElement('div');
    el.className = 'rpk-overlay';
    el.innerHTML = `<style>${PICK_CSS}</style>
      <div class="rpk" role="dialog" aria-modal="true" aria-label="Choose report fields">
        <div class="rpk-h"><b>Choose fields for the PDF</b><span>Only the ticked fields become columns in the report.</span></div>
        <div class="rpk-tools">
          <button type="button" data-act="all">Select all</button>
          <button type="button" data-act="none">Clear</button>
          <span class="rpk-count"></span>
        </div>
        <div class="rpk-list">${all.map(f => `<label class="rpk-item"><input type="checkbox" data-key="${esc(f.key)}"${hidden.has(f.key) ? '' : ' checked'}><span>${esc(f.label)}</span></label>`).join('')}</div>
        <div class="rpk-f"><button type="button" data-act="cancel">Cancel</button><button type="button" class="go" data-act="go">Export PDF</button></div>
      </div>`;
    document.body.appendChild(el);

    const boxes = [...el.querySelectorAll('input[type=checkbox]')];
    const go = el.querySelector('[data-act=go]');
    const count = el.querySelector('.rpk-count');
    const checked = () => boxes.filter(b => b.checked).map(b => b.dataset.key);
    const refresh = () => {
      const n = checked().length;
      count.textContent = `${n} of ${boxes.length} selected`;
      go.disabled = n === 0;
    };
    const finish = (result) => {
      document.removeEventListener('keydown', onKey, true);
      el.remove();
      resolve(result);
    };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); finish(null); } };
    document.addEventListener('keydown', onKey, true);

    el.addEventListener('change', refresh);
    el.addEventListener('click', (e) => {
      if (e.target === el) return finish(null);                       // click outside the dialog
      const act = e.target.closest?.('[data-act]')?.dataset.act;
      if (act === 'all') { boxes.forEach(b => { b.checked = true; }); refresh(); }
      else if (act === 'none') { boxes.forEach(b => { b.checked = false; }); refresh(); }
      else if (act === 'cancel') finish(null);
      else if (act === 'go') {
        const keys = checked();
        if (!keys.length) return;
        saveHidden(boxes.filter(b => !b.checked).map(b => b.dataset.key));
        finish(keys);
      }
    });
    refresh();
    go.focus();
  });
}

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

/* download the PDF.
   A dialog asks which fields to include. To skip it, pass options.fields = ['name', 'mobile', ...].
   Returns the number of pages, or 0 when the dialog was cancelled. */
export async function exportPlayersPdf(data, onProgress, options = {}) {
  const all = fieldsOf(data);
  let fields;
  if (options.fields && options.fields.length) {
    fields = all.filter(f => options.fields.includes(f.key));
    if (!fields.length) fields = all;
  } else {
    const keys = await pickFields(all);
    if (!keys) return 0;
    fields = all.filter(f => keys.includes(f.key));
  }

  await loadLibs();
  await loadFonts();
  const { jsPDF } = window.jspdf;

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

/* fallback when the PDF tools cannot be loaded: a printable page, choose "Save as PDF" in the print window.
   It uses the fields last chosen in the export dialog (or options.fields when given). */
export function printPlayersReport(data, options = {}) {
  const w = window.open('', '_blank');
  if (!w) throw new Error('Allow pop-ups for this site to print the report');
  const all = fieldsOf(data);
  let fields = options.fields && options.fields.length ? all.filter(f => options.fields.includes(f.key)) : rememberedFields(all);
  if (!fields.length) fields = all;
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