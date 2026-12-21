import { useEffect } from 'react';

/* "This page is not valid" screen for any address the app does not know.
 * Use it as the catch-all route:   <Route path="*" element={<NotFound />} />
 * adminHref (optional): shows a small "Organiser? Sign in" link. Public visitors are not pushed to the login. */
const STYLES = `
.nf{--bg:#f3f5f9;--surface:#fff;--line:#dde3ec;--text:#101828;--muted:#566277;--accent:#1e3a8a;--accent2:#27479f;--soft:#e7edfb;
  min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:calc(20px + env(safe-area-inset-top)) 16px calc(20px + env(safe-area-inset-bottom));
  background:var(--bg);color:var(--text);font-family:'Inter',system-ui,-apple-system,'Segoe UI',Roboto,'Noto Sans Devanagari',sans-serif;-webkit-font-smoothing:antialiased;border-top:4px solid var(--accent)}
@media (prefers-color-scheme:dark){.nf{--bg:#0b1220;--surface:#111a2d;--line:#243049;--text:#e8edf6;--muted:#9aa6bb;--accent:#4a6be0;--accent2:#6482ea;--soft:#18264a}}
.nf,.nf *{box-sizing:border-box}
.nf-card{width:100%;max-width:440px;text-align:center;background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:32px 22px 26px;box-shadow:0 1px 2px rgba(16,24,40,.06),0 8px 24px rgba(16,24,40,.06)}
.nf-ic{width:64px;height:64px;margin:0 auto 14px;border-radius:50%;background:var(--soft);color:var(--accent);display:flex;align-items:center;justify-content:center}
.nf-code{font-size:.74rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
.nf h1{margin:6px 0 8px;font-size:1.45rem;line-height:1.3;font-weight:700;letter-spacing:-.01em}
.nf p{margin:0 auto;max-width:340px;color:var(--muted);line-height:1.6;font-size:.95rem}
.nf-path{margin:14px auto 0;max-width:100%;padding:6px 10px;border-radius:8px;background:var(--soft);color:var(--muted);font-size:.78rem;font-family:ui-monospace,Menlo,Consolas,monospace;overflow-wrap:anywhere}
.nf-btns{margin-top:22px;display:flex;flex-direction:column;gap:8px}
.nf-btn{display:flex;align-items:center;justify-content:center;min-height:48px;padding:0 18px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:var(--text);font:inherit;font-weight:600;font-size:.95rem;cursor:pointer;text-decoration:none}
.nf-btn.main{background:var(--accent);border-color:var(--accent);color:#fff}
.nf-btn:focus-visible{outline:3px solid color-mix(in srgb,var(--accent) 40%,transparent);outline-offset:2px}
.nf-foot{margin-top:18px;font-size:.78rem;color:var(--muted)}
.nf-foot a{color:inherit;font-weight:600}
`;

export default function NotFound({ adminHref }) {
  useEffect(() => {
    const prev = document.title;
    document.title = 'Page not found';
    const meta = document.createElement('meta');
    meta.name = 'robots'; meta.content = 'noindex';
    document.head.appendChild(meta);
    return () => { document.title = prev; meta.remove(); };
  }, []);

  const canGoBack = typeof window !== 'undefined' && window.history.length > 1;
  const path = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '';

  return (
    <div className="nf">
      <style>{STYLES}</style>
      <main className="nf-card" role="main">
        <div className="nf-ic" aria-hidden="true">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /><path d="M8.5 8.5l5 5M13.5 8.5l-5 5" /></svg>
        </div>
        <div className="nf-code">Error 404</div>
        <h1>This page is not valid</h1>
        <p>The link may be incorrect, incomplete or no longer active. Please check the address, or ask the organiser for the correct link.</p>
        {path && path !== '/' && <div className="nf-path" title="The address you opened">{path}</div>}
        <div className="nf-btns">
          {canGoBack && <button type="button" className="nf-btn main" onClick={() => window.history.back()}>Go back</button>}
          <button type="button" className="nf-btn" onClick={() => window.location.reload()}>Try again</button>
        </div>
        {adminHref && <div className="nf-foot">Organiser? <a href={adminHref}>Sign in</a></div>}
      </main>
    </div>
  );
}
