import { useState } from 'react';
import { DEFAULT_REPORT_OPTIONS, mergeReportOptions, showPlayersReport } from '../utils/exportPlayersPdf'; // adjust the path

const STATUSES = ['Sold', 'Unsold', 'Available'];
const CATEGORIES = [['Batsman', 'Batsman (includes wicket-keepers)'], ['Bowler', 'Bowler'], ['All-Rounder', 'All-Rounder']];
const COLUMNS = [['photo', 'Photo'], ['role', 'Role'], ['style', 'Bat / Bowl'], ['age', 'Age & nationality'], ['jersey', 'Jersey'], ['stats', 'Stats'], ['base', 'Base price'], ['status', 'Status & sold price']];
const SORTS = [['default', 'Auction order'], ['priceDesc', 'Sold price, high to low'], ['priceAsc', 'Sold price, low to high'], ['name', 'Name A-Z']];
const GROUPS = [['none', 'No grouping'], ['team', 'By team (with team totals)'], ['category', 'By category']];

const only = (keys, all) => Object.fromEntries(all.map((k) => [k, keys.includes(k)]));
const PRESETS = [
  { label: 'Sold, highest first', opts: { status: only(['Sold'], STATUSES), sort: 'priceDesc' } },
  { label: 'Unsold players', opts: { status: only(['Unsold'], STATUSES), sort: 'name' } },
  { label: 'Team-wise sold', opts: { status: only(['Sold'], STATUSES), sort: 'priceDesc', groupBy: 'team' } },
  { label: 'Owners & icon players', opts: { status: only([], STATUSES), extras: { owners: true, icons: true, marked: true } } },
];

const Check = ({ checked, onChange, children }) => (
  <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
    <input type="checkbox" checked={checked} onChange={onChange} />
    {children}
  </label>
);
const Radio = ({ checked, onChange, children }) => (
  <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
    <input type="radio" checked={checked} onChange={onChange} />
    {children}
  </label>
);

/* loadRows: async () => rows   e.g. () => api.exportPlayers({ auctionEvent: activeEvent._id })
   teams:    the teams list (used for owners and icon players)               */
export default function PlayersReportOptions({ loadRows, teams = [], title = 'Players', subtitle = '', onClose }) {
  const [opts, setOpts] = useState(DEFAULT_REPORT_OPTIONS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (group, key, value) => setOpts((o) => ({ ...o, [group]: { ...o[group], [key]: value } }));

  const generate = async () => {
    const win = window.open('', '_blank');          // must happen before any await, or pop-up blockers stop it
    if (!win) { setError('Your browser blocked the pop-up. Allow pop-ups for this site and try again.'); return; }
    setBusy(true);
    setError('');
    try {
      const rows = await loadRows();
      showPlayersReport(win, rows, { title, subtitle }, opts, teams);
    } catch (e) {
      win.close();
      setError(e.message || 'Could not load the players');
    } finally {
      setBusy(false);
    }
  };

  const box = { border: '1px solid var(--border, #cbd5e1)', marginTop: 14, borderRadius: 6, padding: 14 };
  const row = { display: 'flex', flexWrap: 'wrap', gap: '8px 18px' };
  const legend = { fontWeight: 600, marginBottom: 8 };

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.6)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', overflowY: 'auto', padding: 24, zIndex: 1000 }}
    >
      <div
        role="dialog" aria-modal="true" aria-label="Players report options"
        onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 640, background: 'var(--bg2, #1e293b)', color: 'var(--text, inherit)', border: '1px solid var(--border, #334155)', borderRadius: 10, padding: 20 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0 }}>Players report</h3>
          <button onClick={onClose} aria-label="Close" style={{ padding: '4px 10px' }}>Close</button>
        </div>
        {error && <p role="alert" style={{ color: '#ef4444' }}>{error}</p>}

        <div style={box}>
          <div style={legend}>Quick choices</div>
          <div style={row}>
            {PRESETS.map((p) => (
              <button key={p.label} onClick={() => setOpts(mergeReportOptions(p.opts))} style={{ padding: '5px 12px' }}>{p.label}</button>
            ))}
            <button onClick={() => setOpts(DEFAULT_REPORT_OPTIONS)} style={{ padding: '5px 12px' }}>Reset</button>
          </div>
        </div>

        <div style={box}>
          <div style={legend}>Players to print</div>
          <div style={row}>
            {STATUSES.map((s) => (
              <Check key={s} checked={opts.status[s]} onChange={() => set('status', s, !opts.status[s])}>{s}</Check>
            ))}
          </div>
          <div style={{ ...row, marginTop: 10 }}>
            {CATEGORIES.map(([k, label]) => (
              <Check key={k} checked={opts.categories[k]} onChange={() => set('categories', k, !opts.categories[k])}>{label}</Check>
            ))}
          </div>
        </div>

        <div style={box}>
          <div style={legend}>Order</div>
          <div style={row}>
            {SORTS.map(([k, label]) => (
              <Radio key={k} checked={opts.sort === k} onChange={() => setOpts((o) => ({ ...o, sort: k }))}>{label}</Radio>
            ))}
          </div>
          <div style={{ ...legend, marginTop: 12 }}>Group</div>
          <div style={row}>
            {GROUPS.map(([k, label]) => (
              <Radio key={k} checked={opts.groupBy === k} onChange={() => setOpts((o) => ({ ...o, groupBy: k }))}>{label}</Radio>
            ))}
          </div>
        </div>

        <div style={box}>
          <div style={legend}>Columns</div>
          <div style={row}>
            {COLUMNS.map(([k, label]) => (
              <Check key={k} checked={opts.columns[k]} onChange={() => set('columns', k, !opts.columns[k])}>{label}</Check>
            ))}
          </div>
        </div>

        <div style={box}>
          <div style={legend}>Not in the auction</div>
          <div style={row}>
            <Check checked={opts.extras.owners} onChange={() => set('extras', 'owners', !opts.extras.owners)}>Team owners (from team details)</Check>
            <Check checked={opts.extras.icons} onChange={() => set('extras', 'icons', !opts.extras.icons)}>Icon players (from team details)</Check>
            <Check checked={opts.extras.marked} onChange={() => set('extras', 'marked', !opts.extras.marked)}>Players marked icon / owner</Check>
          </div>
        </div>

        <button onClick={generate} disabled={busy} style={{ padding: '8px 18px', marginTop: 16 }}>
          {busy ? 'Preparing...' : 'Open report'}
        </button>
      </div>
    </div>
  );
}