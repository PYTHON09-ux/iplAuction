import { useEffect, useState } from 'react';

/* "Install this app" banner for public pages (team portal, registration, viewer). Do NOT put it on admin screens.
 *  - Android / desktop Chrome and Edge: a real Install button (uses the browser's own install prompt)
 *  - iPhone / iPad: there is no install button on iOS, so it shows the two taps to add it to the Home Screen
 *  - hidden when the app is already installed, and for 14 days after "Not now"                           */
const KEY = 'pwa_install_dismissed_at';
const DAYS = 14;

const isStandalone = () => {
  try { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true; } catch { return false; }
};
const isIos = () => {
  const ua = window.navigator.userAgent || '';
  return /iphone|ipad|ipod/i.test(ua) || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
};
const recentlyDismissed = () => {
  try { const t = Number(localStorage.getItem(KEY)); return t && Date.now() - t < DAYS * 86400000; } catch { return false; }
};

export default function InstallPrompt({ name = 'this app' }) {
  const [evt, setEvt] = useState(null);
  const [hidden, setHidden] = useState(() => isStandalone() || recentlyDismissed());
  const [iosHelp, setIosHelp] = useState(false);
  const ios = !hidden && isIos();

  useEffect(() => {
    const onPrompt = (e) => { e.preventDefault(); setEvt(e); };
    const onInstalled = () => { setHidden(true); setEvt(null); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);

  const dismiss = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* ignore */ } setHidden(true); };
  const install = async () => {
    if (!evt) return;
    try { await evt.prompt(); const r = await evt.userChoice; if (r?.outcome === 'accepted') setHidden(true); else dismiss(); } catch { /* ignore */ }
    setEvt(null);
  };

  if (hidden || (!evt && !ios)) return null;

  return (
    <div role="region" aria-label="Install app" style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 50, padding: '10px 12px calc(10px + env(safe-area-inset-bottom))', pointerEvents: 'none' }}>
      <div style={{ pointerEvents: 'auto', maxWidth: 520, margin: '0 auto', background: 'var(--surface, #fff)', color: 'var(--text, #101828)', border: '1px solid var(--line, #dde3ec)', borderRadius: 14, padding: '12px 14px', boxShadow: '0 8px 28px rgba(16,24,40,.22)', fontFamily: 'inherit' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <img src="/icons/icon-192.png" alt="" width="40" height="40" style={{ borderRadius: 9, flex: 'none' }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: '.92rem' }}>Install {name}</div>
            <div style={{ fontSize: '.78rem', color: 'var(--muted, #566277)', lineHeight: 1.4 }}>Open it from your home screen, like an app.</div>
          </div>
          {evt && <button type="button" onClick={install} style={{ flex: 'none', minHeight: 44, padding: '0 16px', borderRadius: 10, border: 0, background: 'var(--accent, #1e3a8a)', color: '#fff', fontWeight: 700, fontSize: '.9rem', cursor: 'pointer' }}>Install</button>}
          {!evt && ios && <button type="button" onClick={() => setIosHelp(h => !h)} aria-expanded={iosHelp} style={{ flex: 'none', minHeight: 44, padding: '0 14px', borderRadius: 10, border: 0, background: 'var(--accent, #1e3a8a)', color: '#fff', fontWeight: 700, fontSize: '.9rem', cursor: 'pointer' }}>How</button>}
          <button type="button" onClick={dismiss} aria-label="Not now" style={{ flex: 'none', minHeight: 44, minWidth: 36, border: 0, background: 'transparent', color: 'var(--muted, #566277)', fontSize: '1.1rem', cursor: 'pointer' }}>✕</button>
        </div>
        {iosHelp && (
          <ol style={{ margin: '10px 0 2px', paddingLeft: 20, fontSize: '.84rem', lineHeight: 1.6, color: 'var(--text, #101828)' }}>
            <li>Tap the <b>Share</b> button in the browser bar (the square with an arrow).</li>
            <li>Choose <b>Add to Home Screen</b>, then tap <b>Add</b>.</li>
          </ol>
        )}
      </div>
    </div>
  );
}
