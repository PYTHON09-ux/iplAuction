import { useState } from 'react';
import { THEMES, getTheme, themeVars } from './themes';
import ThemedWipe, { WipeCtx } from './ThemedWipe';

export default function ThemePicker({ themeId = 'classic', transitionUrl = '', onChange }) {
  const [run, setRun] = useState(0);
  return (
    <div className="form-group">
      <label>Viewer theme</label>
      <select className="form-control" value={themeId} onChange={e => { onChange({ themeId: e.target.value }); setRun(r => r + 1); }}>
        {Object.entries(THEMES).map(([id, t]) => <option key={id} value={id}>{t.name}</option>)}
      </select>

      <div data-wipe={getTheme(themeId).wipe} style={{ ...themeVars(themeId), position: 'relative', height: 150, marginTop: 8, borderRadius: 10, overflow: 'hidden', background: 'var(--bg)' }}>
        <WipeCtx.Provider value={{ logo: '', video: transitionUrl }}>
          {run > 0 && <ThemedWipe key={run} />}
        </WipeCtx.Provider>
      </div>
      <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={() => setRun(r => r + 1)}>Play transition</button>

      <label style={{ display: 'block', marginTop: 10 }}>Custom transition video (optional, transparent WebM link)</label>
      <input className="form-control" value={transitionUrl} placeholder="https://..." onChange={e => onChange({ transitionUrl: e.target.value.trim() })} />
    </div>
  );
}
