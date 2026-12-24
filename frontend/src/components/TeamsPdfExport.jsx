import { useMemo, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// jsPDF's built-in fonts have no rupee glyph, so the PDF uses "Rs."
const money = (n) => (n === null || n === undefined || Number.isNaN(Number(n)) ? '-' : `Rs. ${Number(n).toLocaleString('en-IN')}`);
const spentOf = (t) => (t.players || []).reduce((s, p) => s + (Number(p.soldPrice) || 0), 0);
/* 0 = owner, 1 = icon player, 2 = everyone else */
const retainRank = (t, p) => (p._id === t.ownerPlayer ? 0 : p._id === t.iconPlayer ? 1 : 2);

/* ---------------- field definitions (match the Team model) ---------------- */
const TEAM_FIELDS = [
  { key: 'name', label: 'Team name', get: (t) => t.name || '', locked: true },
  { key: 'shortName', label: 'Short name', get: (t) => t.shortName || '' },
  { key: 'city', label: 'City', get: (t) => t.city || '' },
  { key: 'owner', label: 'Owner name', get: (t) => t.owner || '' },
  { key: 'icon', label: 'Icon player', get: (t) => t.iconPlayerName || '' },
  { key: 'budget', label: 'Total budget', get: (t) => money(t.budget) },
  { key: 'spent', label: 'Total spent', get: (t) => money(spentOf(t)) },
  { key: 'remaining', label: 'Remaining budget', get: (t) => money(t.remainingBudget) },
  { key: 'count', label: 'Squad size', get: (t) => String((t.players || []).length) },
  { key: 'limits', label: 'Squad size (min-max)', get: (t) => `${t.minPlayers ?? '-'} - ${t.maxPlayers ?? '-'}` },
];

const IMAGE_FIELDS = [
  { key: 'logo', label: 'Team logo', url: (t) => t.logo, fmt: 'PNG' },
  { key: 'ownerImage', label: 'Owner photo', url: (t) => t.ownerImage, fmt: 'JPEG' },
  { key: 'iconImage', label: 'Icon player photo', url: (t) => t.iconPlayerImage, fmt: 'JPEG' },
];

const PLAYER_FIELDS = [
  { key: 'name', label: 'Player', get: (p) => p.name || '' },
  { key: 'role', label: 'Role', get: (p) => p.role || '' },
  { key: 'status', label: 'Status', get: (p) => p.status || '' },
  { key: 'price', label: 'Sold price', get: (p) => money(p.soldPrice) },
];

const DEFAULTS = {
  team: ['name', 'owner', 'icon', 'remaining', 'count'],
  image: [],
  player: ['name', 'role', 'price'],
};

/* ---------------- image helpers ---------------- */
// Redraws through a canvas so webp/avif also work; resolves null if it cannot be loaded (CORS, 404 ...)
const loadImage = (url, fmt) =>
  new Promise((resolve) => {
    if (!url) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        const ctx = c.getContext('2d');
        if (fmt === 'JPEG') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
        ctx.drawImage(img, 0, 0);
        resolve({ data: c.toDataURL(fmt === 'PNG' ? 'image/png' : 'image/jpeg', 0.85), w: img.naturalWidth, h: img.naturalHeight, fmt });
      } catch { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });

// draw inside a box, keeping the aspect ratio, centred
const drawFit = (doc, im, x, y, box) => {
  const r = Math.min(box / im.w, box / im.h);
  const w = im.w * r, h = im.h * r;
  doc.addImage(im.data, im.fmt, x + (box - w) / 2, y + (box - h) / 2, w, h);
};

export default function TeamsPdfExport({ teams = [], auctionName = 'All auctions', onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [teamKeys, setTeamKeys] = useState(DEFAULTS.team);
  const [imageKeys, setImageKeys] = useState(DEFAULTS.image);
  const [playerKeys, setPlayerKeys] = useState(DEFAULTS.player);
  const [layout, setLayout] = useState('detailed'); // 'summary' | 'detailed'
  const [orientation, setOrientation] = useState('portrait');
  const [title, setTitle] = useState(`${auctionName} - Teams`);
  const [selectedIds, setSelectedIds] = useState(null); // null = all teams

  const chosenTeams = useMemo(
    () => (selectedIds ? teams.filter((t) => selectedIds.includes(t._id)) : teams),
    [teams, selectedIds]
  );

  const toggle = (list, setList, key) =>
    setList(list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);

  const toggleTeam = (id) => {
    const current = selectedIds ?? teams.map((t) => t._id);
    setSelectedIds(current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
  };

  const generate = async () => {
    setBusy(true);
    setError('');
    try {
      const doc = new jsPDF({ orientation, unit: 'pt', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const margin = 40;
      const teamFields = TEAM_FIELDS.filter((f) => f.locked || teamKeys.includes(f.key));
      const imageFields = IMAGE_FIELDS.filter((f) => imageKeys.includes(f.key));
      const playerFields = PLAYER_FIELDS.filter((f) => playerKeys.includes(f.key));

      // load every needed image once, in parallel
      const imgs = {}; // `${teamId}:${key}` -> image | null
      await Promise.all(chosenTeams.flatMap((t) => imageFields.map(async (f) => {
        imgs[`${t._id}:${f.key}`] = await loadImage(f.url(t), f.fmt);
      })));
      const missing = Object.values(imgs).filter((v) => !v).length;

      doc.setFont('helvetica', 'bold').setFontSize(18).text(title || 'Teams', margin, 48);
      doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(120)
        .text(`Generated ${new Date().toLocaleString('en-IN')}`, margin, 62);
      doc.setTextColor(0);
      let y = 80;

      if (layout === 'summary') {
        const IMG = 40;
        const head = [...imageFields.map((f) => f.label), ...teamFields.map((f) => f.label)];
        const body = chosenTeams.map((t) => [...imageFields.map(() => ''), ...teamFields.map((f) => f.get(t))]);
        autoTable(doc, {
          startY: y,
          head: [head],
          body,
          styles: { fontSize: 9, cellPadding: 5, valign: 'middle' },
          headStyles: { fillColor: [30, 41, 59] },
          bodyStyles: { minCellHeight: imageFields.length ? IMG + 8 : 0 },
          columnStyles: Object.fromEntries(imageFields.map((_, i) => [i, { cellWidth: IMG + 16 }])),
          margin: { left: margin, right: margin },
          didDrawCell: (d) => {
            if (d.section !== 'body' || d.column.index >= imageFields.length) return;
            const im = imgs[`${chosenTeams[d.row.index]._id}:${imageFields[d.column.index].key}`];
            if (im) drawFit(doc, im, d.cell.x + 8, d.cell.y + 4, IMG);
          },
        });
      } else {
        const BOX = 56;
        chosenTeams.forEach((t) => {
          if (y > pageH - (imageFields.length ? 220 : 150)) { doc.addPage(); y = margin; }
          doc.setFont('helvetica', 'bold').setFontSize(14).setTextColor(0).text(t.name || 'Team', margin, y);
          y += 12;

          if (imageFields.length) {
            imageFields.forEach((f, i) => {
              const x = margin + i * (BOX + 24);
              const im = imgs[`${t._id}:${f.key}`];
              if (im) drawFit(doc, im, x, y, BOX);
              else { doc.setDrawColor(210).rect(x, y, BOX, BOX); }
              doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(120)
                .text(f.label, x, y + BOX + 9, { maxWidth: BOX + 20 });
            });
            doc.setTextColor(0);
            y += BOX + 20;
          }

          const meta = teamFields.filter((f) => f.key !== 'name');
          if (meta.length) {
            autoTable(doc, {
              startY: y,
              body: meta.map((f) => [f.label, f.get(t) || '-']),
              theme: 'plain',
              styles: { fontSize: 9, cellPadding: 2 },
              columnStyles: { 0: { fontStyle: 'bold', cellWidth: 120 } },
              margin: { left: margin, right: pageW / 2 - 20 },
            });
            y = doc.lastAutoTable.finalY + 8;
          }

          if (playerFields.length && (t.players || []).length) {
            const squad = [...t.players].sort((a, b) => retainRank(t, a) - retainRank(t, b));
            autoTable(doc, {
              startY: y,
              head: [['#', ...playerFields.map((f) => f.label)]],
              body: squad.map((p, i) => [
                i + 1,
                ...playerFields.map((f) => (f.key === 'price' && retainRank(t, p) < 2 ? 'Retained' : f.get(p))),
              ]),
              styles: { fontSize: 9, cellPadding: 4 },
              headStyles: { fillColor: [30, 41, 59] },
              margin: { left: margin, right: margin },
              didParseCell: (d) => {
                if (d.section !== 'body' || retainRank(t, squad[d.row.index]) > 1) return;
                const key = playerFields[d.column.index - 1]?.key;   // column 0 is "#"
                if (key === 'name' || key === 'price') {
                  d.cell.styles.textColor = [124, 58, 237];          // purple
                  d.cell.styles.fontStyle = 'bold';
                }
              },
            });
            y = doc.lastAutoTable.finalY + 28;
          } else {
            y += 18;
          }
        });
      }

      const pages = doc.getNumberOfPages();
      for (let i = 1; i <= pages; i++) {
        doc.setPage(i);
        doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(140)
          .text(`Page ${i} of ${pages}`, pageW - margin, pageH - 20, { align: 'right' });
      }
      doc.save(`${(title || 'teams').replace(/[^\w\-]+/g, '_')}.pdf`);
      if (missing) setError(`${missing} image(s) could not be loaded and were left blank.`);
    } catch (e) {
      setError(e.message || 'Could not create the PDF');
    } finally {
      setBusy(false);
    }
  };

  const box = { border: '1px solid var(--border, #cbd5e1)', marginTop: 14, borderRadius: 6, padding: 14, };
  const row = { display: 'flex', flexWrap: 'wrap', gap: '8px 18px' };
  const legend = { fontWeight: 600, marginBottom: 8 };

  const Check = ({ checked, onChange, disabled, children }) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: disabled ? 'default' : 'pointer' }}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={onChange} />
      {children}
    </label>
  );

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.6)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', overflowY: 'auto', padding: 24, zIndex: 1000 }}
    >
      <div
        role="dialog" aria-modal="true" aria-label="Export teams to PDF"
        onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 640, background: 'var(--bg2, #1e293b)', color: 'var(--text, inherit)', border: '1px solid var(--border, #334155)', borderRadius: 10, padding: 20 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0 }}>Export teams to PDF</h3>
          <button onClick={onClose} aria-label="Close" style={{ padding: '4px 10px' }}>Close</button>
        </div>
        {error && <p role="alert" style={{ color: '#b91c1c' }}>{error}</p>}

        <div style={box}>
          <div style={legend}>Title</div>
          <input value={title} onChange={(e) => setTitle(e.target.value)} style={{ width: '100%', padding: 6 }} />
        </div>

        <div style={box}>
          <div style={legend}>Layout</div>
          <div style={row}>
            <Check checked={layout === 'detailed'} onChange={() => setLayout('detailed')}>One section per team, with players</Check>
            <Check checked={layout === 'summary'} onChange={() => setLayout('summary')}>One summary table (a row per team)</Check>
          </div>
          <div style={{ ...row, marginTop: 10 }}>
            <Check checked={orientation === 'portrait'} onChange={() => setOrientation('portrait')}>Portrait</Check>
            <Check checked={orientation === 'landscape'} onChange={() => setOrientation('landscape')}>Landscape</Check>
          </div>
        </div>

        <div style={box}>
          <div style={legend}>Team fields</div>
          <div style={row}>
            {TEAM_FIELDS.map((f) => (
              <Check key={f.key} disabled={f.locked} checked={f.locked || teamKeys.includes(f.key)}
                onChange={() => toggle(teamKeys, setTeamKeys, f.key)}>{f.label}</Check>
            ))}
          </div>
        </div>

        <div style={box}>
          <div style={legend}>Images</div>
          <div style={row}>
            {IMAGE_FIELDS.map((f) => (
              <Check key={f.key} checked={imageKeys.includes(f.key)}
                onChange={() => toggle(imageKeys, setImageKeys, f.key)}>{f.label}</Check>
            ))}
          </div>
        </div>

        {layout === 'detailed' && (
          <div style={box}>
            <div style={legend}>Player columns</div>
            <div style={row}>
              {PLAYER_FIELDS.map((f) => (
                <Check key={f.key} checked={playerKeys.includes(f.key)}
                  onChange={() => toggle(playerKeys, setPlayerKeys, f.key)}>{f.label}</Check>
              ))}
            </div>
          </div>
        )}

        <div style={box}>
          <div style={legend}>Teams to include ({chosenTeams.length} of {teams.length})</div>
          <div style={row}>
            {teams.map((t) => (
              <Check key={t._id} checked={!selectedIds || selectedIds.includes(t._id)} onChange={() => toggleTeam(t._id)}>
                {t.name}
              </Check>
            ))}
          </div>
        </div>

        <button onClick={generate} disabled={busy || !chosenTeams.length} style={{ padding: '8px 18px' }}>
          {busy ? 'Building PDF...' : 'Download PDF'}
        </button>
      </div>
    </div>
  );
}