import { useEffect, useLayoutEffect, useState, useRef, useCallback, createContext, useContext } from 'react';
import { api, formatCurrency, ROLE_COLORS, sponsorImg } from '../utils/api';
import ChatPanel from '../components/ChatPanel.jsx';
import TeamPortal from './TeamPortal.jsx';
import RegisterPage from './RegisterPage.jsx';
import AuctioneerPortal from './AuctioneerPortal.jsx';
import { broadcastApi } from '../utils/broadcastApi';
import Wipe, { WipeCtx, WIPE_SWAP_MS, WIPE_REVEAL_S, WIPE_STAGE_S } from '../theme/ThemedWipe';
import { getTheme, themeVars } from '../theme/themes';
import useViewerLive from '../utils/useViewerLive';

const RESULT_MS = 7000;
/* The cinematic screens (sold, unsold) run in any fullscreen view.
   Set to true to limit them to the pop-out window. */
const CINEMA_NEEDS_POPOUT = false;
/* How many players one "players" slide shows (4 on phones). The players still to come are split
   evenly into as many slides as needed, and each round of the slide loop shows the next slide. */
const PLAYERS_PER_SLOT = 8;

/* ───────────────────────── helpers ───────────────────────── */

function spawnConfetti(container) {
  const colors = ['#e8b84a', '#3b82f6', '#ffffff', '#3ecf8e', '#f0616d'];
  for (let i = 0; i < 90; i++) {
    const el = document.createElement('div');
    const size = 5 + Math.random() * 8;
    const rect = Math.random() > 0.5;
    const dur = 1.8 + Math.random() * 1.4;
    const delay = Math.random() * 0.7;
    el.style.cssText = `position:absolute;top:-20px;left:${Math.random() * 100}%;width:${rect ? size : size * 0.45}px;height:${rect ? size * 0.4 : size}px;background:${colors[i % colors.length]};border-radius:${rect ? 2 : 50}%;animation:vpConfetti ${dur}s ${delay}s ease-in forwards;pointer-events:none;z-index:1;`;
    container.appendChild(el);
    setTimeout(() => el.remove(), (dur + delay) * 1000 + 300);
  }
}

const dv = t => (/[\u0900-\u097F]/.test(t || '') ? ' dv' : '');
const initials = (n = '') => n.split(' ').map(w => w[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();

const ICONS = {
  sun: 'M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  popout: 'M14 3h7v7M10 14L21 3M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5',
  expand: 'M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3',
  shrink: 'M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3',
  x: 'M18 6L6 18M6 6l12 12',
  check: 'M20 6L9 17l-5-5',
  arrow: 'M5 12h14M12 5l7 7-7 7',
  chat: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
  install: 'M12 3v12m0 0l-4-4m4 4l4-4M5 21h14',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  teams: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  bat: 'M4 20l10-10M14 10l6-6',
};
const Icon = ({ name, size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={ICONS[name]} />
  </svg>
);

const statList = s => !s ? [] : [
  s.matches > 0 && { label: 'Matches', val: s.matches, color: '#94a3b8' },
  s.runs > 0 && { label: 'Runs', val: s.runs, color: '#3b82f6' },
  s.wickets > 0 && { label: 'Wickets', val: s.wickets, color: '#f0616d' },
  s.average > 0 && { label: 'Average', val: s.average, color: '#e8b84a' },
  s.strikeRate > 0 && { label: 'Strike rate', val: s.strikeRate, color: '#fb923c' },
  s.economy > 0 && { label: 'Economy', val: s.economy, color: '#a78bfa' },
].filter(Boolean);

/* theme is shared by the page and by every screen drawn on top of it */
const ThemeCtx = createContext({ theme: 'dark', toggle: () => { } });
function ThemeBtn({ className = 'vp-ibtn' }) {
  const { theme, toggle } = useContext(ThemeCtx);
  return (
    <button className={className} onClick={toggle} title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} aria-label="Switch between dark and light mode">
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
    </button>
  );
}

/* shows the whole banner at its own proportions (never cropped) */
function Banner({ src, alt = '', mh = '120px', mw = '100%' }) {
  const [ar, setAr] = useState(2);
  return (
    <span className="bn" style={{ '--ar': ar, '--mh': mh, '--mw': mw }}>
      <img src={src} alt={alt} onLoad={e => { const { naturalWidth: w, naturalHeight: h } = e.target; if (w && h) setAr(w / h); }} />
    </span>
  );
}

/* player picture: always centred and fully visible, never cropped */
function PlayerPhoto({ player, color }) {
  return player.imageUrl
    ? <img src={player.imageUrl} alt={player.name} />
    : <div className="ph-fb" style={{ color }}>{initials(player.name)}</div>;
}

/* ───────────────────────── broadcast building blocks ───────────────────────── */

/* the looping background: slow diagonal lines and two drifting colour glows */
const Scene = () => (
  <div className="scene" aria-hidden="true">
    <i className="scene-g a" /><i className="scene-g b" /><i className="scene-h" />
  </div>
);



function useIsMobile(q = '(max-width: 860px)') {
  const get = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(q).matches : false);
  const [m, setM] = useState(get);
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia(q);
    const f = () => setM(mq.matches);
    mq.addEventListener ? mq.addEventListener('change', f) : mq.addListener(f);
    return () => { mq.removeEventListener ? mq.removeEventListener('change', f) : mq.removeListener(f); };
  }, [q]);
  return m;
}

/* returns the value to show and a counter that bumps when the wipe should play.
   The shown value changes while the wipe covers the screen (WIPE_SWAP_MS, set in theme/ThemedWipe.jsx). */
function useSwap(target, ms = WIPE_SWAP_MS) {
  const [shown, setShown] = useState(target);
  const [wipe, setWipe] = useState(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setWipe(w => w + 1);
    const t = setTimeout(() => setShown(target), ms);
    return () => clearTimeout(t);
  }, [target]); // eslint-disable-line
  return [shown, wipe];
}

/* ───────────────────────── styles ───────────────────────── */

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Inter:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@500;600;700;800&display=swap');
.vp,.vp *,.vp *::before,.vp *::after{box-sizing:border-box}
.vp{
  --disp:'Barlow Condensed','Noto Sans Devanagari','Nirmala UI','Mangal','Arial Narrow',sans-serif;
  --body:'Inter','Noto Sans Devanagari','Nirmala UI',system-ui,sans-serif;
  --r:14px;--r-sm:9px;--sab:env(safe-area-inset-bottom,0px);--sat:env(safe-area-inset-top,0px);
  --bg:#060a14;--surface:#0d1424;--surface2:#141d33;--line:rgba(255,255,255,.08);--line2:rgba(255,255,255,.16);
  --text:#edf1fa;--muted:#98a6c6;--faint:#62708f;
  --ok:#3ecf8e;--ok-bg:rgba(62,207,142,.12);--ok-line:rgba(62,207,142,.35);
  --bad:#f0616d;--bad-bg:rgba(240,97,109,.12);--bad-line:rgba(240,97,109,.32);
  --warn:#e8b84a;--warn-bg:rgba(232,184,74,.12);--gold:#e8b84a;--bid:#e8b84a;--accent:#3b82f6;--rc:#e8b84a;
  --pn1:#0f2a6b;--pn2:#08122e;
  --bc-bg:#070c1a;--bc-text:#f4f7fd;--bc-muted:rgba(244,247,253,.72);--bc-card:rgba(255,255,255,.06);--bc-line:rgba(255,255,255,.14);
  --bc-hatch:rgba(255,255,255,.05);--bc-glow1:rgba(47,109,246,.30);--bc-glow2:rgba(232,184,74,.16);
  --shadow:0 12px 40px rgba(0,0,0,.45);--scrim:rgba(3,6,14,.78);
  color-scheme:dark;
}
.vp[data-theme=light]{
  --bg:#edf0f6;--surface:#ffffff;--surface2:#f2f5fa;--line:rgba(12,24,60,.1);--line2:rgba(12,24,60,.2);
  --text:#0c1838;--muted:#4f5e86;--faint:#8793b3;
  --ok:#0f9b6a;--ok-bg:rgba(15,155,106,.1);--ok-line:rgba(15,155,106,.35);
  --bad:#c8283c;--bad-bg:rgba(200,40,60,.08);--bad-line:rgba(200,40,60,.3);
  --warn:#b7791f;--warn-bg:rgba(232,184,74,.16);--gold:#c08a14;--bid:#b7791f;--accent:#1e5bd8;
  --bc-bg:#f4f6fb;--bc-text:#0c1838;--bc-muted:#4f5e86;--bc-card:#ffffff;--bc-line:rgba(12,24,60,.12);
  --bc-hatch:rgba(12,24,60,.055);--bc-glow1:rgba(47,109,246,.16);--bc-glow2:rgba(232,184,74,.2);
  --shadow:0 12px 36px rgba(12,24,60,.16);--scrim:rgba(12,24,60,.55);
  color-scheme:light;
}
.vp{position:relative;height:100vh;height:100dvh;display:flex;flex-direction:column;overflow:hidden;background:var(--bg);color:var(--text);font-family:var(--body);-webkit-font-smoothing:antialiased;font-size:14px}
.vp button{font-family:inherit;color:inherit}
.vp :focus-visible{outline:2px solid var(--gold);outline-offset:2px}
.dv{line-height:1.4!important;font-weight:700}

@keyframes vpConfetti{to{transform:translateY(105vh) rotate(720deg);opacity:0}}
@keyframes vpPulse{50%{opacity:.3}}
@keyframes vpFade{from{opacity:0}to{opacity:1}}
@keyframes vpSheet{from{transform:translateY(100%)}to{transform:none}}
@keyframes vpPop{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes vpSpin{to{transform:rotate(360deg)}}
@keyframes rvUp{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}
@keyframes phIn{from{opacity:0;transform:translateY(3%)}to{opacity:1;transform:none}}
@keyframes ovIn{from{opacity:0}to{opacity:1}}
@keyframes ovOut{to{opacity:0}}
@keyframes hatchMove{to{transform:translateX(30.9px)}}
@keyframes driftA{to{transform:translate(16%,12%)}}
@keyframes driftB{to{transform:translate(-14%,-10%)}}
@keyframes wipePass{from{transform:translate3d(0,0,0) skewX(-14deg)}to{transform:translate3d(200%,0,0) skewX(-14deg)}}
@keyframes barDown{from{width:100%}to{width:0}}
@keyframes bidFlash{from{background:color-mix(in srgb,var(--gold) 38%,transparent)}to{background:transparent}}
@media (prefers-reduced-motion:reduce){.vp *{animation-duration:.01ms!important;animation-iteration-count:1!important;animation-delay:0s!important}}
.rv{animation:rvUp .7s cubic-bezier(.22,1,.36,1) both;animation-delay:calc(var(--base,0s) + var(--d,0s))}
.dot{width:8px;height:8px;border-radius:50%;background:var(--bad);box-shadow:0 0 0 4px color-mix(in srgb,var(--bad) 22%,transparent);animation:vpPulse 1.3s ease-in-out infinite;flex-shrink:0;display:inline-block}

/* ── looping background (used by every broadcast screen) ── */
.scene{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:0;background:var(--bc-bg)}
.scene-g{position:absolute;border-radius:50%}
.scene-g.a{left:-12%;top:-25%;width:64%;height:90%;background:radial-gradient(closest-side,var(--bc-glow1),transparent);animation:driftA 24s ease-in-out infinite alternate}
.scene-g.b{right:-12%;bottom:-30%;width:60%;height:85%;background:radial-gradient(closest-side,var(--bc-glow2),transparent);animation:driftB 28s ease-in-out infinite alternate}
.scene-h{position:absolute;inset:0 -60px;background:repeating-linear-gradient(115deg,var(--bc-hatch) 0 1px,transparent 1px 28px);animation:hatchMove 3.2s linear infinite}
.vp.fs>.scene{z-index:0}

/* ── navy photo panel with a gold slanted edge ── */
.pnwrap{position:relative;z-index:2;min-height:0;background:var(--gold);clip-path:polygon(0 0,100% 0,95.5% 100%,0 100%);animation:phIn .8s ease both}
.pn{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:clamp(18px,4vh,48px) clamp(18px,3vw,44px);background:linear-gradient(160deg,var(--pn1),var(--pn2));clip-path:polygon(0 0,100% 0,94.4% 100%,0 100%);color:#fff;overflow:hidden}
.pn::before{content:"";position:absolute;inset:0 -60px;background:repeating-linear-gradient(115deg,rgba(255,255,255,.055) 0 1px,transparent 1px 28px);animation:hatchMove 3.2s linear infinite}
.pn::after{content:"";position:absolute;left:50%;bottom:9%;width:58%;height:6%;transform:translateX(-50%);background:radial-gradient(ellipse,rgba(0,0,0,.55),transparent 70%)}
.pn img,.pn .ph-fb{position:relative;z-index:1}
.pn img{max-width:88%;max-height:90%;width:auto;height:auto;object-fit:contain;filter:drop-shadow(0 22px 26px rgba(0,0,0,.5))}
.ph-fb{font-family:var(--disp);font-weight:800;font-size:clamp(5rem,14vw,11rem);opacity:.35;line-height:1}

/* ── cinematic screens: sold, unsold ── */
.ov{position:absolute;inset:0;z-index:40;display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);color:var(--bc-text);background:var(--bc-bg);overflow:hidden;animation:ovIn .35s ease both,ovOut .5s ease calc(var(--dur,6s) - .5s) forwards}
.ov>*{position:relative;z-index:2}
.ov>.scene{position:absolute;z-index:0}

.ov .rv{--base:.75s}
.ov-body{display:flex;flex-direction:column;justify-content:center;gap:clamp(10px,2vh,22px);padding:clamp(22px,4vw,72px) clamp(22px,4vw,72px) clamp(22px,4vw,72px) clamp(10px,1vw,20px);min-width:0}
.kick{display:flex;align-items:center;gap:10px;font-size:clamp(11px,1.15vw,15px);font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--gold)}
.ov-name{font-family:var(--disp);font-weight:800;line-height:1.06;font-size:clamp(3rem,7.4vw,8.8rem);overflow-wrap:anywhere;padding-block:.04em}
.rule{display:block;height:4px;width:clamp(90px,10vw,150px);border-radius:2px;background:var(--gold)}
.ov-bar{position:absolute!important;left:0;right:0;bottom:0;height:4px;background:var(--bc-line);z-index:6!important}
.ov-bar i{display:block;height:100%;background:var(--gold);animation:barDown 6s linear forwards}
.res-title{font-family:var(--disp);font-weight:800;line-height:1.05;letter-spacing:.03em;font-size:clamp(4rem,11vw,12rem);color:var(--gold)}
.ov-res.unsold .res-title{color:var(--bad)}
.res-to{font-size:clamp(11px,1.15vw,15px);font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--bc-muted)}
.res-team{display:flex;align-items:center;gap:clamp(14px,2vw,28px);align-self:flex-start;max-width:100%;padding:clamp(10px,1.5vh,16px) clamp(16px,2.2vw,30px) clamp(10px,1.5vh,16px) clamp(10px,1.5vh,16px);border-radius:12px;background:linear-gradient(120deg,color-mix(in srgb,var(--tc,#1e5bd8) 82%,#050a18),color-mix(in srgb,var(--tc,#1e5bd8) 42%,#050a18));border-left:6px solid var(--gold);color:#fff;box-shadow:0 16px 40px color-mix(in srgb,var(--tc,#1e5bd8) 38%,transparent)}
.res-team .vp-tlogo{width:clamp(56px,7vw,110px);height:clamp(56px,7vw,110px);border-radius:12px;font-size:1.5rem;border:2px solid rgba(255,255,255,.45)}
.res-team span{font-family:var(--disp);font-weight:800;line-height:1.1;font-size:clamp(2rem,5.2vw,6rem);min-width:0;overflow-wrap:anywhere}
.res-lbl{font-size:clamp(11px,1.15vw,15px);font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--bc-muted);margin-bottom:-8px}
.res-price{font-family:var(--disp);font-weight:800;line-height:1.05;font-size:clamp(3.2rem,8.2vw,9.2rem);font-variant-numeric:tabular-nums;display:inline-block;align-self:flex-start;padding-bottom:8px;border-bottom:5px solid var(--gold)}
.ov-res.unsold .res-price{font-size:clamp(2.2rem,4.8vw,5.6rem);border-bottom-color:var(--bad)}
.res-sub{font-size:clamp(14px,1.5vw,21px);color:var(--bc-muted)}

/* ── header, hero ── */
.vp-head{position:relative;z-index:5;display:flex;align-items:center;gap:12px;padding:calc(9px + var(--sat)) 18px 9px;background:var(--surface);border-bottom:1px solid var(--line);flex-shrink:0}
.vp-brand{flex:1;min-width:0;display:flex;align-items:center;gap:10px}
.vp-mark{width:5px;height:30px;border-radius:2px;background:linear-gradient(180deg,var(--gold),var(--accent));flex:none}
.vp-kicker{font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--muted);line-height:1.3}
.vp-kicker b{display:block;font-family:var(--disp);font-size:1.15rem;font-weight:700;letter-spacing:.02em;text-transform:none;color:var(--text);line-height:1.2}
.vp-tools{display:flex;align-items:center;gap:8px}
.vp-live{display:inline-flex;align-items:center;gap:8px;padding:6px 13px;border-radius:6px;font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;background:var(--bad);color:#fff}
.vp-live.idle{background:var(--surface2);color:var(--muted);border:1px solid var(--line)}
.vp-live .dot{background:#fff;box-shadow:none;width:7px;height:7px}
.vp-clock{font-size:12px;color:var(--faint);font-variant-numeric:tabular-nums;min-width:62px;text-align:right}
.vp-ibtn{width:38px;height:38px;border-radius:9px;border:1px solid var(--line);background:var(--surface2);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;color:var(--muted);transition:color .15s,border-color .15s;-webkit-tap-highlight-color:transparent}
.vp-ibtn:hover{color:var(--text);border-color:var(--line2)}
.vp-hero{position:relative;flex-shrink:0;margin:12px 18px 10px;border-radius:var(--r);overflow:hidden;display:flex;align-items:center;gap:clamp(16px,3vw,40px);padding:clamp(14px,2.4vh,26px) clamp(16px,3vw,40px) clamp(14px,2.4vh,26px) clamp(20px,3vw,44px);min-height:clamp(170px,27vh,320px);color:#fff;background:linear-gradient(120deg,#060e26,#0c2262 62%,#123288);border:1px solid var(--line2)}
.vp-hero.compact{min-height:0;padding:10px 18px 10px 22px;gap:16px}
.vp-hero::before{content:"";position:absolute;inset:0 -60px;background:repeating-linear-gradient(115deg,rgba(255,255,255,.05) 0 1px,transparent 1px 28px);animation:hatchMove 3.2s linear infinite;pointer-events:none}
.vp-hero::after{content:"";position:absolute;left:0;top:0;bottom:0;width:5px;background:linear-gradient(180deg,var(--gold),#3b82f6)}
.vp-hero-banner{position:relative;z-index:1;flex:0 1 54%;align-self:stretch;display:flex;align-items:center;justify-content:center;min-width:0}
.vp-hero.compact .vp-hero-banner{flex:0 0 auto;align-self:auto}
.vp-hero-text{position:relative;z-index:1;min-width:0;flex:1}
.vp-hero-name{font-family:var(--disp);font-weight:800;line-height:1.1;font-size:clamp(2.2rem,5.6vw,5.8rem);padding-block:.04em;overflow-wrap:anywhere}
.vp-hero.compact .vp-hero-name{font-size:clamp(1.4rem,2.6vw,2.4rem)}
.vp-hero-meta{margin-top:8px;color:rgba(255,255,255,.78);font-size:clamp(13px,1.3vw,18px);line-height:1.5}
.vp-hero.compact .vp-hero-meta{margin-top:2px;font-size:13px}
.vp-logo{border-radius:14px;background:rgba(255,255,255,.12);display:flex;align-items:center;justify-content:center;color:var(--gold)}
.bn{display:block;flex:none;max-width:100%;aspect-ratio:var(--ar,2);width:min(var(--mw,100%),calc(var(--mh,120px) * var(--ar,2)))}
.bn img{display:block;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 10px 24px rgba(0,0,0,.35))}

.vp-strip{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;padding:0 18px 10px;flex-shrink:0}
.vp-stat{background:var(--surface);border:1px solid var(--line);border-left:4px solid var(--c);border-radius:var(--r-sm);padding:9px 14px;display:flex;align-items:baseline;justify-content:space-between;gap:8px}
.vp-stat b{font-family:var(--disp);font-size:1.7rem;font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums;color:var(--c)}
.vp-stat span{font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}

/* ── live stage ── */
.vp-main{position:relative;z-index:1;flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:12px;padding:0 18px 12px}
.vp-stage{min-height:0;display:grid;grid-template-columns:minmax(0,4fr) minmax(0,7fr);gap:12px}
.vp-photo{position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden;min-height:0;border-radius:var(--r);border:1px solid var(--line2);background:linear-gradient(165deg,var(--pn1),var(--pn2));padding:clamp(14px,3vh,34px)}
.vp-photo::before{content:"";position:absolute;inset:0 -60px;background:repeating-linear-gradient(115deg,rgba(255,255,255,.055) 0 1px,transparent 1px 28px);animation:hatchMove 3.2s linear infinite}
.vp-photo::after{content:"";position:absolute;left:50%;bottom:6%;width:56%;height:5%;transform:translateX(-50%);background:radial-gradient(ellipse,rgba(0,0,0,.5),transparent 70%)}
.vp-photo img,.vp-photo .ph-fb{position:relative;z-index:1;color:#fff}
.vp-photo img{max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain;filter:drop-shadow(0 18px 22px rgba(0,0,0,.5))}
.vp-badge{position:absolute;z-index:2;top:14px;left:14px;display:inline-flex;align-items:center;gap:8px;padding:5px 12px;border-radius:5px;font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;animation:vpPop .3s ease}
.vp-badge.live{background:var(--bad);color:#fff}
.vp-badge.live .dot{background:#fff;box-shadow:none;width:7px;height:7px}
.vp-badge.sold{background:var(--ok);color:#052b1b}
.vp-badge.unsold{background:var(--bad);color:#fff}
.vp-cap{display:none}
.vp-m-sub{display:none}
.vp-info{display:flex;flex-direction:column;gap:14px;padding:22px 24px;overflow-y:auto;min-height:0;border-radius:var(--r);border:1px solid var(--line);background:var(--surface)}
.vp-info::-webkit-scrollbar{width:4px}.vp-info::-webkit-scrollbar-thumb{background:var(--line2);border-radius:2px}
.vp-role{display:inline-block;align-self:flex-start;padding:4px 12px;border-radius:4px;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;border:1px solid currentColor}
.vp-name{font-family:var(--disp);font-size:clamp(2.6rem,5vw,5.4rem);font-weight:800;line-height:1.08;margin-top:8px;overflow-wrap:anywhere;padding-block:.04em}
.vp-sub{color:var(--muted);margin-top:6px;font-size:clamp(12px,1.2vw,15px);line-height:1.5}
.vp-sec{font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin-bottom:8px}
.vp-bid{border-radius:var(--r);padding:18px 22px;border:1px solid var(--line);border-left:5px solid var(--gold);background:var(--surface2);display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
.vp-bid.sold{border-left-color:var(--ok);background:var(--ok-bg)}
.vp-bid.unsold{border-left-color:var(--bad);background:var(--bad-bg)}
.vp-bid-label{font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin-bottom:4px}
.vp-bid-amt{font-family:var(--disp);font-size:clamp(3rem,6vw,6.6rem);font-weight:800;line-height:1.05;color:var(--bid);font-variant-numeric:tabular-nums;display:inline-block;border-radius:6px;animation:bidFlash .8s ease-out}
.vp-bid.sold .vp-bid-amt{color:var(--ok)}.vp-bid.unsold .vp-bid-amt{color:var(--bad)}
.vp-bidder{display:flex;align-items:center;gap:14px;min-width:0}
.vp-tlogo{width:clamp(46px,4.6vw,76px);height:clamp(46px,4.6vw,76px);border-radius:12px;overflow:hidden;display:flex;align-items:center;justify-content:center;font-family:var(--disp);font-weight:700;color:#fff;font-size:1.1rem;flex-shrink:0}
.vp-tlogo img{width:100%;height:100%;object-fit:cover}
.vp-bidder b{display:block;font-family:var(--disp);font-size:clamp(1.6rem,3vw,3.1rem);font-weight:800;line-height:1.12;overflow-wrap:anywhere}
.vp-bidder small{display:block;color:var(--muted);font-size:clamp(12px,1.1vw,15px)}
.vp-hist{display:flex;flex-direction:column;gap:6px}
.vp-hist-row{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:10px 18px;border-radius:var(--r-sm);background:var(--surface2);border:1px solid var(--line);font-family:var(--disp);font-weight:700;font-size:clamp(1.3rem,2.4vw,2.5rem);line-height:1.15;color:var(--muted)}
.vp-hist-row span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-block:.1em}
.vp-hist-row span:last-child{font-variant-numeric:tabular-nums}
.vp-hist-row.top{background:var(--ok-bg);border-color:var(--ok-line);color:var(--ok);animation:bidFlash .8s ease-out}
.vp-numbers{display:grid;grid-template-columns:repeat(auto-fit,minmax(92px,1fr));gap:8px}
.vp-num{background:var(--surface2);border:1px solid var(--line);border-left:3px solid var(--sc,var(--accent));border-radius:var(--r-sm);padding:10px 12px}
.vp-num b{display:block;font-family:var(--disp);font-size:1.8rem;font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums}
.vp-num span{font-size:11px;color:var(--muted);font-weight:600}

/* ── first view / between players / paused / before the auction ── */
.stg{position:relative;grid-column:1/-1;overflow:hidden;border-radius:var(--r);border:1px solid var(--line2);display:grid;grid-template-columns:1fr;min-height:0;background:var(--bc-bg);color:var(--bc-text)}
.stg.split{grid-template-columns:minmax(0,5fr) minmax(0,7fr)}
.stg>*{position:relative;z-index:2}
.stg>.scene{position:absolute;z-index:0}

.stg-top{position:absolute!important;z-index:6!important;top:14px;right:16px;display:flex;align-items:center;gap:10px}
.stg-pill{display:inline-flex;align-items:center;gap:9px;padding:7px 15px;border-radius:5px;font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;background:var(--pn2);color:#fff;border:1px solid var(--gold)}
.pn.col{flex-direction:column;align-items:flex-start;justify-content:flex-start;gap:clamp(8px,1.5vh,14px);padding:clamp(54px,8vh,72px) clamp(40px,6vw,96px) clamp(16px,3vh,32px) clamp(18px,3vw,40px)}
.pn.col>*{position:relative;z-index:1}
.deck{position:relative;display:flex;align-items:center;justify-content:center;text-align:center;padding:clamp(46px,6.5vh,62px) clamp(12px,2vw,30px) clamp(26px,3.6vh,36px);min-height:0;overflow:hidden}

.slide{position:relative;z-index:2;width:100%;max-height:100%;display:flex;flex-direction:column;align-items:center;gap:clamp(8px,1.6vh,18px)}
.deck-dots{position:absolute;bottom:12px;left:0;right:0;display:flex;justify-content:center;gap:7px;align-items:center;z-index:3;font-size:12px;font-weight:700;color:var(--bc-muted)}
.deck-dots i{width:7px;height:7px;border-radius:50%;background:var(--bc-line)}
.deck-dots i.on{width:22px;border-radius:4px;background:var(--gold)}
.id-name{font-family:var(--disp);font-weight:800;line-height:1.1;font-size:clamp(2.4rem,6vw,6.4rem);padding-block:.04em;overflow-wrap:anywhere}
.id-desc{color:var(--bc-muted);font-size:clamp(13px,1.4vw,19px);line-height:1.5;max-width:760px}
.kpis{display:flex;flex-wrap:wrap;gap:12px;justify-content:center}
.kpi{min-width:clamp(110px,12vw,170px);padding:12px 18px;border-radius:10px;background:var(--bc-card);border:1px solid var(--bc-line);border-top:3px solid var(--gold)}
.kpi b{display:block;font-family:var(--disp);font-weight:800;font-size:clamp(1.7rem,3vw,3rem);line-height:1.1;font-variant-numeric:tabular-nums}
.kpi span{font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--bc-muted)}
.h-line{display:flex;align-items:center;gap:14px;width:100%;max-width:900px;font-size:clamp(11px,1.15vw,15px);font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:var(--gold)}
.h-line::before,.h-line::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,transparent,var(--gold),transparent)}
.tiles{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;max-width:1500px}
.tile{width:clamp(130px,15vw,230px);display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px;border-radius:10px;background:var(--bc-card);border:1px solid var(--bc-line);border-top:3px solid var(--gold)}
.tiles.teams .tile{gap:clamp(10px,1.5vh,16px);padding:clamp(16px,2.2vh,26px) clamp(12px,1.4vw,20px)}
.tile .lg{width:100%;height:clamp(48px,9vh,96px);display:flex;align-items:center;justify-content:center;background:#fff;border-radius:8px;padding:4px 8px}
.tile .lg img{max-width:100%;max-height:100%;object-fit:contain}
.tile .lg.team{background:transparent;padding:0}
.tile .lg.team .vp-tlogo{width:clamp(52px,10vh,100px);height:clamp(52px,10vh,100px)}
.tile b{font-size:clamp(13px,1.3vw,19px);font-weight:700;text-align:center;overflow-wrap:anywhere;line-height:1.4}
.tile small{font-size:clamp(11px,1vw,15px);color:var(--bc-muted)}
.mono{display:flex;align-items:center;justify-content:center;width:100%;height:100%;border-radius:8px;background:linear-gradient(135deg,var(--pn1),var(--pn2));color:#fff;font-family:var(--disp);font-weight:800;font-size:1.6rem}
.sp-tier{padding:6px 18px;border-radius:4px;font-size:clamp(11px,1.15vw,15px);font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#101828;background:var(--gold)}
.sp-card{background:#fff;border-radius:16px;border:1px solid var(--bc-line);box-shadow:0 24px 60px rgba(0,0,0,.25);padding:clamp(18px,4vh,46px) clamp(24px,4vw,62px);max-width:92%;min-width:clamp(220px,30vw,500px);display:flex;align-items:center;justify-content:center}
.sp-card img{display:block;max-height:clamp(70px,24vh,250px);max-width:100%;object-fit:contain}
.sp-card .mono{width:clamp(110px,16vh,190px);height:clamp(110px,16vh,190px);border-radius:16px;font-size:clamp(3rem,7vh,5.5rem)}
.sp-nm{font-family:var(--disp);font-weight:800;line-height:1.12;font-size:clamp(2.2rem,5vw,5.2rem);overflow-wrap:anywhere;padding-block:.04em}

/* dedicated team slide: team colour on the logo card */
.sp-card.tm{border-top:8px solid var(--tc,var(--gold))}

/* owner and icon player cards on the team slide */
.ppl{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;width:100%;max-width:900px}
.person{display:flex;align-items:center;gap:clamp(10px,1.4vw,18px);padding:10px clamp(14px,1.8vw,26px) 10px 10px;border-radius:12px;background:var(--bc-card);border:1px solid var(--bc-line);border-left:4px solid var(--gold);min-width:clamp(220px,24vw,360px);max-width:100%;text-align:left}
.person-ph{flex:none;width:clamp(64px,12vh,128px);height:clamp(64px,12vh,128px);border-radius:10px;overflow:hidden;display:flex;align-items:center;justify-content:center;background:linear-gradient(160deg,var(--pn1),var(--pn2));color:#fff;font-family:var(--disp);font-weight:800;font-size:1.8rem}
.person-ph img{width:100%;height:100%;object-fit:cover;object-position:center top}
.person-ph.fit img{object-fit:contain;object-position:center}
.person-tx{min-width:0}
.person-tx small{display:block;font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--gold);margin-bottom:2px}
.person-tx b{display:block;font-family:var(--disp);font-weight:800;line-height:1.15;font-size:clamp(1.3rem,2.4vw,2.6rem);overflow-wrap:anywhere}
.vp.fs .person{min-width:clamp(260px,28vw,460px)}
.vp.fs .person-ph{width:clamp(80px,15vh,170px);height:clamp(80px,15vh,170px)}
.vp.fs .person-tx b{font-size:clamp(1.5rem,2.8vw,3.2rem)}

/* team slide grid: logo and team name on the left, owner and icon player on the right */
.tm-grid{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:clamp(16px,2.6vw,40px);align-items:center;width:100%;max-width:1500px}
.tm-grid.solo{grid-template-columns:1fr}
.tm-left{display:flex;flex-direction:column;align-items:center;gap:clamp(10px,2vh,20px);min-width:0}
.tm-left .sp-card{min-width:0;width:100%;max-width:100%;padding:clamp(14px,3vh,32px)}
.tm-left .sp-card img{max-height:clamp(110px,34vh,400px)}
.vp.fs .tm-left .sp-card{min-width:0}
.vp.fs .tm-left .sp-card img{max-height:clamp(140px,40vh,460px)}
.tm-left .sp-nm{text-align:center;font-size:clamp(2.6rem,5.6vw,6.2rem)}
.tm-right{display:flex;flex-direction:column;gap:clamp(10px,2vh,18px);min-width:0}
.tm-right .person,.vp.fs .tm-right .person{min-width:0;width:100%}
.tm-right .person-ph{width:clamp(88px,21vh,210px);height:clamp(88px,21vh,210px)}
.tm-right .person-tx b{font-size:clamp(1.8rem,3.6vw,4.2rem)}
.tm-right .person-tx small{font-size:clamp(12px,1.2vw,17px)}
.vp.fs .tm-right .person-ph{width:clamp(110px,26vh,260px);height:clamp(110px,26vh,260px)}
.vp.fs .tm-right .person-tx b{font-size:clamp(2.2rem,4vw,5rem)}

/* purse slide: what every team still has left to spend */
.pu-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(8px,1.4vh,14px);width:100%;max-width:1300px}
.pu-card{display:flex;align-items:center;gap:clamp(10px,1.2vw,18px);padding:clamp(8px,1.4vh,14px) clamp(12px,1.4vw,20px) clamp(8px,1.4vh,14px) clamp(8px,1.4vh,14px);border-radius:12px;background:var(--bc-card);border:1px solid var(--bc-line);border-left:5px solid var(--tc,var(--gold));min-width:0;text-align:left}
.pu-card .vp-tlogo{width:clamp(40px,7vh,72px);height:clamp(40px,7vh,72px)}
.pu-tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px}
.pu-tx b{font-size:clamp(13px,1.3vw,20px);font-weight:700;line-height:1.4;overflow-wrap:anywhere}
.pu-tx small{font-size:clamp(11px,1vw,14px);color:var(--bc-muted)}
.pu-track{height:6px;border-radius:3px;background:var(--bc-line);overflow:hidden}
.pu-track i{display:block;height:100%;border-radius:3px;background:var(--tc,var(--gold))}
.pu-amt{flex:none;font-family:var(--disp);font-weight:800;line-height:1.1;font-size:clamp(1.5rem,3vw,3.4rem);color:var(--gold);font-variant-numeric:tabular-nums}
.vp.fs .pu-card .vp-tlogo{width:clamp(48px,9vh,92px);height:clamp(48px,9vh,92px)}
.vp.fs .pu-tx b{font-size:clamp(14px,1.5vw,24px)}
.vp.fs .pu-amt{font-size:clamp(1.8rem,3.4vw,4.2rem)}

/* full view slides: last result (sold / unsold) and auction paused */
.fv{position:absolute;inset:0;z-index:2;display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);text-align:left}
.fv.unsold .res-title{color:var(--bad)}
.fv.unsold .res-price{font-size:clamp(2.2rem,4.8vw,5.6rem);border-bottom-color:var(--bad)}
.ps-slide .ps-icon{justify-content:center}
.ps-slide .ps-player{background:var(--bc-card);border-color:var(--bc-line);text-align:center}
.ps-slide .ps-player small{color:var(--bc-muted)}
.fv .res-title{font-size:clamp(3rem,7vw,8rem)}
/* the wipe that reveals a player going on the bid is drawn inside the stage */
.vp-stage{position:relative}

@media (max-width:860px){
  .tm-grid{grid-template-columns:1fr}
  .tm-right .person-ph,.vp.fs .tm-right .person-ph{width:84px;height:84px}
  .tm-right .person-tx b,.vp.fs .tm-right .person-tx b{font-size:1.7rem}
  .tm-left .sp-nm{font-size:clamp(2.2rem,10vw,3.4rem)}
  .tiles .tile{width:calc(33.333% - 8px)}
  .pu-grid{grid-template-columns:1fr}
}

/* players slide: round photo with the name beside it */
.pl-count{font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--bc-muted);margin-top:-6px}
.pl-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:clamp(8px,1.4vh,14px);width:100%;max-width:1300px}
.pl-card{display:flex;flex-direction:column;align-items:center;gap:4px;padding:11px 11px 13px;border-radius:12px;background:var(--bc-card);border:1px solid var(--bc-line);border-top:3px solid var(--gold);min-width:0}
.pl-ph{width:100%;height:clamp(70px,16.5vh,200px);border-radius:8px;background:linear-gradient(160deg,var(--pn1),var(--pn2));display:flex;align-items:center;justify-content:center;overflow:hidden;color:#fff;font-family:var(--disp);font-weight:800;font-size:1.8rem}
.pl-ph img{max-width:100%;max-height:100%;object-fit:contain}
.pl-card b{width:100%;font-size:clamp(.9rem,1.5vh + .42rem,1.25rem);line-height:1.5;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-card small{font-size:clamp(11px,1vw,14px);color:var(--bc-muted)}
.pl-price{margin-top:2px;padding:2px 11px;border-radius:4px;background:var(--gold);color:#101828;font-family:var(--disp);font-weight:800;font-size:clamp(1.1rem,2vh + .3rem,1.55rem);line-height:1.3}

.wait{display:flex;flex-direction:column;align-items:center;gap:10px}
.wait b{font-family:var(--disp);font-weight:800;font-size:clamp(2rem,4vw,4rem);line-height:1.2}
.wait-ic{width:64px;height:64px;border-radius:50%;background:var(--bc-card);border:1px solid var(--bc-line);display:flex;align-items:center;justify-content:center;color:var(--gold)}
/* last result / paused panel text */
.rs-kick{display:flex;align-items:center;gap:9px;font-size:11px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:var(--gold)}
.rs-photo{flex:1;min-height:0;width:100%;display:flex;align-items:center;justify-content:center}
.rs-photo img{max-width:92%;max-height:100%;object-fit:contain;filter:drop-shadow(0 16px 20px rgba(0,0,0,.5))}
.rs-photo .mono{width:clamp(90px,16vh,170px);height:clamp(90px,16vh,170px);font-size:3rem;background:rgba(255,255,255,.12)}
.rs-name{font-family:var(--disp);font-weight:800;line-height:1.1;font-size:clamp(2rem,4vw,4.4rem);overflow-wrap:anywhere;padding-block:.04em}
.rs-badge{padding:4px 16px;border-radius:4px;font-weight:800;font-size:clamp(12px,1.2vw,17px);letter-spacing:.14em}
.rs-badge.sold{background:var(--gold);color:#101828}.rs-badge.unsold{background:var(--bad);color:#fff}
.rs-team{display:flex;align-items:center;gap:12px;min-width:0}
.rs-team .vp-tlogo{width:clamp(40px,5vw,68px);height:clamp(40px,5vw,68px);border-radius:10px;border:2px solid rgba(255,255,255,.45)}
.rs-team b{font-family:var(--disp);font-weight:800;line-height:1.15;font-size:clamp(1.4rem,2.6vw,2.8rem);overflow-wrap:anywhere}
.rs-price{font-family:var(--disp);font-weight:800;line-height:1.05;color:var(--gold);font-size:clamp(2.4rem,5vw,5.4rem)}
.rs-sub{color:rgba(255,255,255,.78);font-size:clamp(13px,1.3vw,18px);line-height:1.5}
.ps-icon{display:flex;gap:10px;height:clamp(36px,6vh,64px)}
.ps-icon i{display:block;width:clamp(12px,2.2vh,24px);height:100%;border-radius:4px;background:var(--gold)}
.ps-title{font-family:var(--disp);font-weight:800;line-height:1.1;font-size:clamp(2.4rem,5.6vw,6rem);padding-block:.04em}
.ps-player{margin-top:6px;padding:12px 16px;border-radius:10px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.2);max-width:100%}
.ps-player small{display:block;color:rgba(255,255,255,.72);font-size:12px;margin-bottom:2px}
.ps-player b{display:block;font-family:var(--disp);font-weight:800;font-size:clamp(1.4rem,2.6vw,2.8rem);line-height:1.25;overflow-wrap:anywhere}
.ps-player span{color:var(--gold);font-weight:700;font-size:clamp(13px,1.3vw,18px)}

/* ── side panel ── */
.vp-side{display:flex;flex-direction:column;min-height:0;overflow:hidden;border-radius:var(--r);border:1px solid var(--line);background:var(--surface)}
.vp-tabs{display:flex;gap:4px;padding:6px;border-bottom:1px solid var(--line);flex-shrink:0}
.vp-tab{flex:1;height:36px;border:0;border-radius:8px;background:transparent;font-size:13px;font-weight:600;color:var(--muted);cursor:pointer}
.vp-tab.on{background:var(--surface2);color:var(--text)}
.vp-scroll{flex:1;overflow-y:auto;min-height:0}
.vp-scroll::-webkit-scrollbar{width:4px}.vp-scroll::-webkit-scrollbar-thumb{background:var(--line2);border-radius:2px}
.vp-teams{padding:10px;display:flex;flex-direction:column;gap:8px}
.vp-team{background:var(--surface2);border:1px solid var(--line);border-radius:var(--r-sm);padding:11px}
.vp-team-top{display:flex;align-items:center;gap:10px}
.vp-team-top .vp-tlogo{width:32px;height:32px;border-radius:8px;font-size:.72rem}
.vp-team-name{font-weight:600;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vp-team-meta{font-size:11px;color:var(--muted)}
.vp-team-purse{margin-left:auto;font-family:var(--disp);font-size:1.15rem;font-weight:700;color:var(--ok)}
.vp-team-purse.low{color:var(--warn)}
.vp-track{height:4px;background:var(--line);border-radius:2px;margin:9px 0 8px;overflow:hidden}
.vp-track i{display:block;height:100%;border-radius:2px;transition:width .6s ease}
.vp-mini{display:flex;flex-wrap:wrap;gap:4px}
.vp-mini span{display:inline-flex;align-items:center;gap:5px;padding:3px 8px;border-radius:6px;background:var(--surface);border:1px solid var(--line);font-size:11px}
.vp-mini em{font-style:normal;color:var(--faint)}
.vp-mini i{width:6px;height:6px;border-radius:50%}
.vp-row{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid var(--line)}
.vp-row:last-child{border-bottom:0}
.vp-av{width:34px;height:34px;border-radius:50%;background:var(--surface2);overflow:hidden;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700}
.vp-av img{width:100%;height:100%;object-fit:cover}
.vp-row-main{flex:1;min-width:0}
.vp-row-main b{display:block;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vp-row-main small{font-size:11px;color:var(--muted)}
.vp-row-end{text-align:right;flex-shrink:0}
.vp-row-end b{display:block;font-size:12px;color:var(--ok)}
.vp-row-end small{font-size:11px;color:var(--muted)}
.vp-pill{padding:3px 10px;border-radius:99px;font-size:11px;font-weight:600;flex-shrink:0}
.vp-pill.sold{background:var(--ok-bg);color:var(--ok)}.vp-pill.unsold{background:var(--bad-bg);color:var(--bad)}.vp-pill.available{background:var(--warn-bg);color:var(--warn)}
.vp-empty{padding:30px 0;text-align:center;color:var(--faint);font-size:13px}


/* ── modal result (normal mode) ── */
.vp-modal{position:absolute;inset:0;z-index:30;display:flex;padding:14px;background:var(--scrim);animation:vpFade .2s ease;overflow:auto;border-radius:var(--r)}
.vp-pop{position:relative;z-index:2;width:100%;max-width:460px;margin:auto;background:var(--surface);border:1px solid var(--line2);border-radius:22px;overflow:hidden;box-shadow:var(--shadow);animation:vpPop .3s cubic-bezier(.22,1,.36,1)}
.vp-pop-bar{height:4px}.vp-pop.sold .vp-pop-bar{background:var(--ok)}.vp-pop.unsold .vp-pop-bar{background:var(--bad)}
.vp-pop-img{position:relative;height:clamp(110px,22vh,230px);display:flex;align-items:flex-end;justify-content:center;overflow:hidden;background:var(--surface2)}
.vp-pop-img img{position:relative;height:100%;width:100%;object-fit:contain;object-position:bottom}
.vp-pop.unsold .vp-pop-img{filter:grayscale(.8)}
.vp-pop-body{padding:16px 22px calc(20px + var(--sab));text-align:center}
.vp-verdict{display:inline-flex;align-items:center;gap:7px;padding:5px 14px;border-radius:99px;font-size:13px;font-weight:700;margin-bottom:10px}
.vp-pop.sold .vp-verdict{background:var(--ok-bg);color:var(--ok)}.vp-pop.unsold .vp-verdict{background:var(--bad-bg);color:var(--bad)}
.vp-pop h3{font-family:var(--disp);font-size:2.3rem;font-weight:800;line-height:1}
.vp-pop-meta{color:var(--muted);font-size:13px;margin:5px 0 14px}
.vp-pop-price{font-family:var(--disp);font-size:3.2rem;font-weight:800;line-height:1;color:var(--ok)}
.vp-pop.unsold .vp-pop-price{font-size:2rem;color:var(--bad)}
.vp-pop-by{display:flex;align-items:center;gap:12px;justify-content:center;margin:14px 0;padding:10px 14px;background:var(--surface2);border:1px solid var(--line);border-radius:12px;text-align:left}
.vp-pop-by .vp-tlogo{width:42px;height:42px;border-radius:10px}
.vp-cta{width:100%;min-height:48px;border-radius:12px;border:1px solid var(--line2);background:var(--surface2);font-size:15px;font-weight:600;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;margin-top:6px}
.vp-cta:hover{border-color:var(--text)}

.vp-pop-img .ph-fb{font-size:4.5rem;color:var(--muted)}


/* ── mobile dock, sheets, chat ── */
.vp-backdrop{position:fixed;inset:0;z-index:5000;background:var(--scrim);animation:vpFade .2s}
.vp-sheet{position:fixed;left:0;right:0;bottom:0;z-index:5001;max-height:78vh;display:flex;flex-direction:column;background:var(--surface);border-radius:20px 20px 0 0;border-top:1px solid var(--line2);animation:vpSheet .3s cubic-bezier(.22,1,.36,1);padding-bottom:var(--sab)}
.vp-handle{width:40px;height:4px;border-radius:2px;background:var(--line2);margin:10px auto 6px;flex-shrink:0}
.vp-fab{position:fixed;right:18px;bottom:calc(18px + var(--sab));z-index:4000;width:52px;height:52px;border-radius:50%;border:0;background:var(--gold);color:#101828;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:var(--shadow)}
.vp-fab b,.vp-dock b.bdg{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;padding:0 4px;border-radius:9px;background:var(--bad);color:#fff;font-size:10px;display:flex;align-items:center;justify-content:center;border:2px solid var(--bg)}
.vp-dock{display:none}
.vp-chat{position:fixed;left:0;right:0;bottom:0;z-index:6000;height:74vh;display:flex;flex-direction:column;background:var(--surface);border-radius:20px 20px 0 0;border-top:1px solid var(--line2);box-shadow:var(--shadow);animation:vpSheet .28s cubic-bezier(.22,1,.36,1);padding-bottom:calc(8px + var(--sab))}
.vp-chat.closed{display:none}
.vp-chat-in{flex:1;display:flex;flex-direction:column;overflow:hidden}
.vp-foot{text-align:center;padding:6px 8px calc(6px + var(--sab));font-size:11px;color:var(--faint);border-top:1px solid var(--line);background:var(--surface);flex-shrink:0}

/* ── fullscreen: no header, the slides use the whole screen ── */
.fs-tools{position:absolute;z-index:50;right:14px;bottom:12px;padding:6px 8px;border-radius:12px;background:var(--scrim);opacity:0;transition:opacity .25s}
.fs-tools:hover,.fs-tools:focus-within{opacity:1}
@media (hover:none){.fs-tools{opacity:.6}}
.vp.fs .vp-main{grid-template-columns:1fr;padding:10px 12px}
.vp.fs .vp-stage{grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:16px}
.vp.fs .vp-info{background:color-mix(in srgb,var(--surface) 86%,transparent);backdrop-filter:blur(10px);padding:clamp(20px,2.6vw,44px);gap:clamp(12px,2vh,22px)}
.vp.fs .vp-name{font-size:clamp(3rem,6.4vw,7.6rem)}
.vp.fs .vp-sub{font-size:clamp(14px,1.5vw,22px)}
.vp.fs .vp-bid{padding:clamp(14px,2.4vh,28px) clamp(18px,2.4vw,36px)}
.vp.fs .vp-bid-amt{font-size:clamp(3.4rem,7.6vw,9rem)}
.vp.fs .vp-bidder b{font-size:clamp(2rem,4vw,4.8rem)}
.vp.fs .vp-hist-row{font-size:clamp(1.5rem,2.8vw,3.2rem);padding:clamp(8px,1.4vh,14px) 22px}
.vp.fs .vp-num b{font-size:clamp(2rem,3.2vw,3.8rem)}
.vp.fs .stg{border-color:var(--bc-line)}
.vp.fs .h-line{font-size:clamp(13px,1.5vw,22px)}
.vp.fs .tile{width:clamp(160px,17vw,290px)}
.vp.fs .tile .lg.team .vp-tlogo{width:clamp(64px,12vh,120px);height:clamp(64px,12vh,120px)}
.vp.fs .tile b{font-size:clamp(14px,1.5vw,24px)}
.vp.fs .tile small{font-size:clamp(12px,1.2vw,18px)}
.vp.fs .kpi{min-width:clamp(130px,14vw,230px)}
.vp.fs .kpi b{font-size:clamp(2rem,3.6vw,4rem)}
.vp.fs .id-desc{font-size:clamp(14px,1.6vw,24px)}
.vp.fs .sp-card{min-width:clamp(260px,34vw,620px)}
.vp.fs .sp-card img{max-height:clamp(90px,28vh,320px)}

/* ── tablet ── */
@media (max-width:1100px){
  .vp-main{grid-template-columns:minmax(0,1fr) 300px}
  .vp-stage{grid-template-columns:1fr;grid-template-rows:minmax(170px,36%) 1fr}
}

/* ── phones: the page scrolls, a dock sits at the bottom ── */
@media (max-width:860px){
  .vp{height:auto;min-height:100vh;min-height:100dvh;overflow:visible}
  .vp-head{padding:calc(8px + var(--sat)) 12px 8px;position:sticky;top:0}
  .vp-clock,.vp-hide-m{display:none}
  .vp-hero{flex-direction:column;text-align:center;margin:10px 12px 8px;min-height:0;gap:10px;padding:14px 14px 14px 18px}
  .vp-hero-banner{flex:none;width:100%}
  .vp-hero-name{font-size:clamp(1.8rem,9vw,2.8rem)}
  .vp-hero.compact{flex-direction:row;text-align:left;padding:8px 12px 8px 16px;gap:12px}
  .vp-hero.compact .vp-hero-banner{width:auto}
  .vp-hero.compact .vp-hero-name{font-size:1.25rem}
  .vp-hero.compact .vp-hero-meta{display:none}
  .vp-strip{padding:0 12px 8px;gap:6px}
  .vp-stat{flex-direction:column;align-items:flex-start;gap:2px;padding:8px 10px}
  .vp-stat b{font-size:1.4rem}
  .vp-stat span{font-size:9px;letter-spacing:.08em}
  .vp-main{display:block;flex:none;padding:0 12px 96px}
  .vp-stage{display:flex;flex-direction:column;gap:10px}
  .vp-photo{flex:none;height:42vh;min-height:250px;max-height:400px;padding:14px}
  .vp-cap{display:flex;flex-direction:column;gap:6px;position:absolute;z-index:3;left:0;right:0;bottom:0;padding:34px 14px 12px;background:linear-gradient(transparent,rgba(4,9,24,.88));color:#fff;text-align:left}
  .vp-cap b{font-family:var(--disp);font-weight:800;font-size:clamp(1.9rem,9vw,2.8rem);line-height:1.15;overflow-wrap:anywhere}
  .vp-cap span{align-self:flex-start;font-size:10px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;padding:3px 9px;border-radius:4px;border:1px solid var(--gold);color:var(--gold)}
  .vp-photo img{max-height:78%}
  .vp-info{overflow:visible;padding:16px;gap:12px}
  .vp-info .vp-id{display:none}
  .vp-info .vp-m-sub{display:block}
  .vp-bid{padding:14px 16px}
  .vp-bid-amt{font-size:clamp(3rem,16vw,4.6rem)}
  .vp-bidder b{font-size:1.7rem}
  .vp-hist-row{font-size:1.35rem;padding:9px 14px}
  .vp-side{display:none}
  .vp-modal{display:block;padding:10px}
  .vp-pop{position:sticky;top:calc(70px + var(--sat));margin:0 auto}
  .stg{min-height:70vh}
  .stg.split{grid-template-columns:1fr}
  .pnwrap{min-height:280px;clip-path:polygon(0 0,100% 0,100% 94%,0 100%)}
  .pn{clip-path:polygon(0 0,100% 0,100% 92.5%,0 98.5%)}
  .pn.col{padding:56px 18px 24px}
  .deck{padding:22px 14px 40px;min-height:440px}
  .pl-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .pl-ph{height:clamp(74px,15vh,120px)}
  .stg-pill{font-size:10px;padding:6px 11px}
  .vp-dock{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:4500;gap:8px;padding:8px 12px calc(8px + var(--sab));background:color-mix(in srgb,var(--surface) 94%,transparent);backdrop-filter:blur(12px);border-top:1px solid var(--line2)}
  .vp-dock button{position:relative;flex:1;display:flex;align-items:center;justify-content:center;gap:8px;padding:11px 8px;border-radius:10px;border:1px solid var(--line);background:var(--surface2);font-size:13px;font-weight:700;cursor:pointer;min-height:46px;-webkit-tap-highlight-color:transparent}
  .vp-dock button.on{border-color:var(--gold);color:var(--gold)}
  .vp-fab{display:none}
  .vp-foot{padding-bottom:calc(84px + var(--sab))}
  .ov{grid-template-columns:1fr;grid-template-rows:minmax(0,38%) minmax(0,62%)}
  .ov .pnwrap{min-height:0;clip-path:polygon(0 0,100% 0,100% 94%,0 100%)}
  .ov .pn{clip-path:polygon(0 0,100% 0,100% 92.5%,0 98.5%)}
  .ov-body{padding:14px 18px;justify-content:flex-start;overflow:hidden;gap:10px}
  .fv{grid-template-columns:1fr;grid-template-rows:minmax(0,38%) minmax(0,62%)}
  .fv .pnwrap{min-height:0;clip-path:polygon(0 0,100% 0,100% 94%,0 100%)}
  .fv .pn{clip-path:polygon(0 0,100% 0,100% 92.5%,0 98.5%)}
  .fv .res-title{font-size:clamp(2.2rem,11vw,3.4rem)}
  .fv .res-price{font-size:clamp(2.6rem,13vw,4rem)}
  .fv .res-team span{font-size:clamp(1.6rem,8vw,2.4rem)}
  /* fullscreen on a phone keeps a one-screen layout */
  .vp.fs{height:100dvh;overflow:hidden}
  .vp.fs .vp-main{display:grid;flex:1;padding:6px 12px 10px}
  .vp.fs .vp-stage{display:grid;grid-template-columns:1fr;grid-template-rows:36% 1fr}
  .vp.fs .vp-photo{height:auto;min-height:0;max-height:none}
  .vp.fs .vp-info{overflow-y:auto}
  .vp .stg>.wipe,.vp .deck>.wipe,.vp .vp-stage>.wipe{position:absolute;inset:0;z-index:30;overflow:hidden;pointer-events:none}
  /* PNG logos: no box behind them. Other formats keep the current style. */
.vp.vp .sp-card:has(> img[src*=".png" i]){background:none;border:0;box-shadow:none}
.vp.vp .vp-tlogo:has(> img[src*=".png" i]){background:transparent!important;border:0;box-shadow:none}

/* bigger boxes for PNG logos only */

/* team slide */
.vp.vp.vp .tm-left .sp-card:has(> img[src*=".png" i]){width:100%;padding:0}
.vp.vp.vp .tm-left .sp-card img[src*=".png" i]{width:100%;height:clamp(180px,48vh,560px);max-height:none;object-fit:contain}

/* all teams slide and purse slide */
.vp.vp.vp .tile .lg.team:has(img[src*=".png" i]){height:auto}
.vp.vp.vp .tile .vp-tlogo:has(> img[src*=".png" i]){width:clamp(90px,18vh,190px);height:clamp(90px,18vh,190px)}
.vp.vp.vp .pu-card .vp-tlogo:has(> img[src*=".png" i]){width:clamp(64px,11vh,120px);height:clamp(64px,11vh,120px)}

/* sold and last result */
.vp.vp.vp .res-team .vp-tlogo:has(> img[src*=".png" i]){width:clamp(90px,11vw,180px);height:clamp(90px,11vw,180px)}

/* transition logo */
.vp.vp.vp .wipe-logo[src*=".png" i]{width:min(75%,700px);height:65%;max-height:none}

/* tournament logo */
.vp.vp .bn:has(> img[src*=".png" i]){width:min(100%,calc(var(--mh,120px) * var(--ar,2) * 1.35))}

/* keep logos whole, not cropped */
.vp.vp .vp-tlogo img[src*=".png" i]{object-fit:contain}

/* zoom PNG logos past their built-in margin: change these numbers to taste */
.vp.vp{--zoom-big:1.6;--zoom-small:1.35}

/* team slide, tournament logo, transition */
.vp.vp.vp .tm-left .sp-card img[src*=".png" i],
.vp.vp.vp .bn img[src*=".png" i],
.vp.vp.vp .wipe-logo[src*=".png" i]{scale:var(--zoom-big)}

/* logos in the small boxes: teams, purse, results */
.vp.vp.vp .vp-tlogo img[src*=".png" i]{scale:var(--zoom-small)}
}
`;

function useInjectedStyles() {
  useEffect(() => {
    ['vp-v9-styles', 'vp-v8-styles', 'vp-v7-styles', 'vp-v6-styles', 'vp-v5-styles'].forEach(id => document.getElementById(id)?.remove());
    const s = document.createElement('style');
    s.id = 'vp-v9-styles';
    s.textContent = CSS;
    document.head.appendChild(s);
  }, []);
}

/* ───────────────────────── sold, unsold ───────────────────────── */

/* sold or unsold result (fullscreen) */
function ResultOverlay({ popup, onDismiss }) {
  const ref = useRef(null);
  const sold = popup.type === 'sold';
  const { player, price, team, teamName } = popup;
  const base = popup.base ?? player.basePrice;
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;
  useEffect(() => {
    let c;
    if (sold && ref.current) c = setTimeout(() => spawnConfetti(ref.current), 700);
    const t = setTimeout(() => dismissRef.current(), RESULT_MS);
    return () => { clearTimeout(t); clearTimeout(c); };
  }, []); // eslint-disable-line
  const tc = team?.color || '#1e5bd8';
  const vars = sold
    ? { '--tc': tc, '--pn1': `color-mix(in srgb, ${tc} 62%, #060b1c)`, '--pn2': `color-mix(in srgb, ${tc} 28%, #060b1c)` }
    : { '--tc': '#c8283c', '--pn1': '#3a0f19', '--pn2': '#141a30' };
  return (
    <div className={`ov ov-res ${sold ? 'sold' : 'unsold'}`} ref={ref} onClick={onDismiss} style={{ ...vars, '--dur': `${RESULT_MS / 1000}s` }}>
      <Scene />
      <div className="pnwrap"><div className="pn"><PlayerPhoto player={player} color="#fff" /></div></div>
      <div className="ov-body">
        <div className="res-title rv" style={{ '--d': '.05s' }}>{sold ? 'SOLD' : 'UNSOLD'}</div>
        <i className="rule rv" style={{ '--d': '.12s' }} />
        <div className={`ov-name rv${dv(player.name)}`} style={{ '--d': '.18s', fontSize: 'clamp(2.2rem,5vw,5.6rem)' }}>{player.name}</div>
        {sold ? (
          <>
            <div className="res-to rv" style={{ '--d': '.28s' }}>Sold to</div>
            <div className="res-team rv" style={{ '--d': '.34s' }}>
              <div className="vp-tlogo" style={{ background: team?.color || '#172038' }}>{team?.logo ? <img src={team.logo} alt="" /> : team?.shortName}</div>
              <span className={dv(teamName).trim()}>{teamName}</span>
            </div>
            <div className="res-lbl rv" style={{ '--d': '.44s' }}>Final price</div>
            <div className="res-price rv" style={{ '--d': '.5s' }}>{formatCurrency(price)}</div>
            {team?.remainingBudget != null && <div className="res-sub rv" style={{ '--d': '.6s' }}>Purse left {formatCurrency(team.remainingBudget)}</div>}
          </>
        ) : (
          <>
            <div className="res-sub rv" style={{ '--d': '.28s' }}>No team placed a bid</div>
            {base != null && <div className="res-lbl rv" style={{ '--d': '.36s' }}>Base price</div>}
            {base != null && <div className="res-price rv" style={{ '--d': '.42s' }}>{formatCurrency(base)}</div>}
          </>
        )}
      </div>
      <div className="ov-bar"><i style={{ animationDuration: `${RESULT_MS / 1000}s` }} /></div>
      <Wipe />
    </div>
  );
}

/* compact result for normal viewing, shown inside the page container */
function ResultPopup({ popup, onDismiss }) {
  const ref = useRef(null);
  const sold = popup.type === 'sold';
  const { player, price, team, teamName } = popup;
  const base = popup.base ?? player.basePrice;
  useEffect(() => { if (sold && ref.current) spawnConfetti(ref.current); }, [sold]);
  useEffect(() => { ref.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }); }, []);
  return (
    <div className="vp-modal" ref={ref} onClick={onDismiss} role="dialog" aria-modal="true">
      <div className={`vp-pop ${sold ? 'sold' : 'unsold'}`} onClick={e => e.stopPropagation()}>
        <div className="vp-pop-bar" />
        <div className="vp-pop-img"><PlayerPhoto player={player} color={sold ? 'var(--ok)' : 'var(--bad)'} /></div>
        <div className="vp-pop-body">
          <div className="vp-verdict"><Icon name={sold ? 'check' : 'x'} size={14} />{sold ? 'Sold' : 'Unsold'}</div>
          <h3 className={dv(player.name).trim()}>{player.name}</h3>
          <div className="vp-pop-meta">{[player.role, player.age && `Age ${player.age}`].filter(Boolean).join(', ')}</div>
          {sold ? (
            <>
              <div className="vp-bid-label">Final price</div>
              <div className="vp-pop-price">{formatCurrency(price)}</div>
              {teamName && (
                <div className="vp-pop-by">
                  <div className="vp-tlogo" style={{ background: team?.color || 'var(--surface2)' }}>{team?.logo ? <img src={team.logo} alt="" /> : team?.shortName}</div>
                  <div className="vp-bidder"><div>
                    <small>Acquired by</small><b className={dv(teamName).trim()} style={{ fontSize: '1.3rem' }}>{teamName}</b>
                    {team?.remainingBudget != null && <small>Purse left {formatCurrency(team.remainingBudget)}</small>}
                  </div></div>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="vp-bid-label">{base != null ? 'Base price, no bids received' : 'No bids received'}</div>
              {base != null && <div className="vp-pop-price">{formatCurrency(base)}</div>}
              <div style={{ height: 14 }} />
            </>
          )}
          <button className="vp-cta" onClick={onDismiss}>Continue auction <Icon name="arrow" /></button>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── presentation stage (before the auction, between players, paused) ───────────────────────── */

/* full slide with the players still to come, shown a slot at a time:
   a round photo with the player's name beside it */
function PlayersSlide({ list, from, total, title = 'Players in the auction' }) {
  return (
    <div className="slide">
      <div className="h-line rv" style={{ '--d': '.05s' }}>{title}</div>
      <div className="pl-count rv" style={{ '--d': '.1s' }}>{from + 1} to {from + list.length} of {total}</div>
      <div className="pl-grid">
        {list.map((p, i) => (
          <div className="pl-card rv" key={p._id} style={{ '--d': `${0.12 + i * 0.06}s` }}>
            <div className="pl-ph">{p.imageUrl ? <img src={p.imageUrl} alt="" /> : initials(p.name)}</div>
            <b className={dv(p.name).trim()}>{p.name}</b>
            <small>{p.role}</small>
            <span className="pl-price">{formatCurrency(p.basePrice)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const TIER = { Title: 'Title partner', Associate: 'Associate partner', Partner: 'Official partner' };
const Mono = ({ name }) => <div className="mono">{initials(name)}</div>;

function IdentitySlide({ event, players, teams }) {
  const meta = [event.season && `Season ${event.season}`, event.description].filter(Boolean).join(', ');
  const minBase = players.length ? Math.min(...players.map(p => p.basePrice || 0)) : 0;
  const purse = teams[0]?.budget;
  return (
    <div className="slide">
      <div className="kick rv" style={{ '--d': '.05s' }}>Live player auction</div>
      {event.logo && <div className="rv" style={{ '--d': '.1s' }}><Banner src={event.logo} mh="clamp(100px,26vh,270px)" mw="min(660px,82vw)" /></div>}
      <div className={`id-name rv${dv(event.name)}`} style={{ '--d': '.18s' }}>{event.name}</div>
      {meta && <div className="id-desc rv" style={{ '--d': '.26s' }}>{meta}</div>}
      <div className="kpis rv" style={{ '--d': '.34s' }}>
        <div className="kpi"><b>{players.length}</b><span>Players</span></div>
        <div className="kpi"><b>{teams.length}</b><span>Teams</span></div>
        {purse != null && <div className="kpi"><b>{formatCurrency(purse)}</b><span>Team purse</span></div>}
        {players.length > 0 && <div className="kpi"><b>{formatCurrency(minBase)}</b><span>Base price from</span></div>}
      </div>
    </div>
  );
}

/* all teams together on one slide */
function TeamsSlide({ teams }) {
  return (
    <div className="slide">
      <div className="h-line rv" style={{ '--d': '.05s' }}>The teams</div>
      <div className="tiles teams">
        {teams.slice(0, 12).map((t, i) => (
          <div className="tile rv" key={t._id} style={{ '--d': `${0.1 + i * 0.05}s` }}>
            <div className="lg team"><div className="vp-tlogo" style={{ background: t.color || 'var(--pn1)' }}>{t.logo ? <img src={t.logo} alt="" /> : t.shortName}</div></div>
            <b className={dv(t.name).trim()}>{t.name}</b>
            <small>Purse {formatCurrency(t.remainingBudget)}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

/* owner / icon player card: photo (or initials) beside a label and a name */
function PersonCard({ label, name, image, fit, delay, role }) {
  return (
    <div className="person rv" style={{ '--d': delay }}>
      <div className={`person-ph${fit ? ' fit' : ''}`}>
        {image ? <img src={image} alt={name || label} /> : initials(name)}
      </div>
      <div className="person-tx">
        <small>{label}</small>
        <b className={dv(name).trim()}>{name || 'To be announced'}</b>
        {role && <span>{role}</span>}
      </div>
    </div>
  );
}

/* one full slide per team: logo, name, owner and icon player */
function TeamSlide({ team: t, index, total }) {
  const tc = t.color || '#1e5bd8';
  const hasOwner = t.owner || t.ownerImage;
  const hasIcon = t.iconPlayerName || t.iconPlayerImage;
  const roleOf = id => t.players?.find(p => p._id === id)?.role;
  return (
    <div className="slide" style={{ '--tc': tc }}>
      <div className="sp-tier rv" style={{ '--d': '.05s' }}>Team {index + 1} of {total}</div>
      <div className={`tm-grid${hasOwner || hasIcon ? '' : ' solo'}`}>
        <div className="tm-left">
          <div className="sp-card tm rv" style={{ '--d': '.12s' }}>
            {t.logo
              ? <img src={t.logo} alt={t.name} />
              : <div className="mono" style={{ background: tc }}>{t.shortName || initials(t.name)}</div>}
          </div>
          <div className={`sp-nm rv${dv(t.name)}`} style={{ '--d': '.2s' }}>{t.name}</div>
        </div>
        {(hasOwner || hasIcon) && (
          <div className="tm-right">
            {hasOwner && <PersonCard label="Owner" name={t.owner} image={t.ownerImage} delay=".28s" role={roleOf(t.ownerPlayer)} />}
            {hasIcon && <PersonCard label="Icon player" name={t.iconPlayerName} image={t.iconPlayerImage} fit delay=".34s" role={roleOf(t.iconPlayer)} />}
          </div>
        )}
      </div>
    </div>
  );
}

/* what every team still has left to spend; shown between players and while the auction is paused */
function PurseSlide({ teams }) {
  return (
    <div className="slide">
      <div className="h-line rv" style={{ '--d': '.05s' }}>Purse remaining</div>
      <div className="pu-grid">
        {teams.slice(0, 12).map((t, i) => {
          const budget = t.budget ?? 0;
          const left = t.remainingBudget ?? 0;
          const pct = budget ? Math.max(0, Math.min(100, Math.round((left / budget) * 100))) : 0;
          return (
            <div className="pu-card rv" key={t._id} style={{ '--d': `${0.1 + i * 0.05}s`, '--tc': t.color || 'var(--gold)' }}>
              <div className="vp-tlogo" style={{ background: t.color || 'var(--pn1)' }}>{t.logo ? <img src={t.logo} alt="" /> : t.shortName}</div>
              <div className="pu-tx">
                <b className={dv(t.name).trim()}>{t.name}</b>
                <div className="pu-track"><i style={{ width: `${pct}%` }} /></div>
                <small>{t.players?.length ?? 0} players, spent {formatCurrency(budget - left)}</small>
              </div>
              <div className="pu-amt">{formatCurrency(left)}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PartnersSlide({ sponsors }) {
  return (
    <div className="slide">
      <div className="h-line rv" style={{ '--d': '.05s' }}>Our partners</div>
      <div className="tiles">
        {sponsors.slice(0, 12).map((s, i) => {
          const src = sponsorImg(s);
          return (
            <div className="tile rv" key={s._id} style={{ '--d': `${0.1 + i * 0.05}s` }}>
              <div className="lg">{src ? <img src={src} alt="" /> : <Mono name={s.name} />}</div>
              <b className={dv(s.name).trim()}>{s.name}</b>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SponsorSlide({ s }) {
  const src = sponsorImg(s);
  return (
    <div className="slide">
      <div className="sp-tier rv" style={{ '--d': '.05s' }}>{TIER[s.tier] || 'Official partner'}</div>
      <div className="sp-card rv" style={{ '--d': '.12s' }}>{src ? <img src={src} alt={s.name} /> : <Mono name={s.name} />}</div>
      <div className={`sp-nm rv${dv(s.name)}`} style={{ '--d': '.2s' }}>{s.name}</div>
    </div>
  );
}

/* groups the upcoming players for the controller page: by playing role (batsman, bowler, ...)
   or by the answer to one of the registration form questions ('answer:<key>') */
const groupOf = (p, by) => {
  if (typeof by === 'string' && by.startsWith('answer:')) {
    const a = (p.answers || []).find(x => x.key === by.slice(7));
    return (a && String(a.value).trim()) || 'Not answered';
  }
  return p.role || 'Other';
};

/* splits a list into equal slots of at most `per` */
function chunkEqual(list, per) {
  if (!list.length) return [];
  const count = Math.ceil(list.length / per);
  const size = Math.ceil(list.length / count);
  const out = [];
  for (let i = 0; i < count; i++) {
    const part = list.slice(i * size, (i + 1) * size);
    if (part.length) out.push({ from: i * size, list: part });
  }
  return out;
}


/* shrinks a slide that is taller than the stage (desktop and TV only) */
function FitSlide({ children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const box = ref.current;
    const deck = box.parentElement;
    const slide = box.querySelector(':scope > .slide');
    if (!slide) return undefined;            // the full view result slide sizes itself
    const fit = () => {
      box.style.transform = '';
      if (window.matchMedia('(max-width: 860px)').matches) return;
      const cs = getComputedStyle(deck);
      const room = deck.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const scale = Math.min(1, room / slide.scrollHeight);
      if (scale < 1) box.style.transform = `scale(${scale})`;
    };
    const ro = new ResizeObserver(fit);
    ro.observe(deck);
    ro.observe(slide);
    fit();
    return () => ro.disconnect();
  }, []);
  return <div ref={ref} className={children.some(Boolean) ? 'fit' : undefined}>{children}</div>;
}

/* The slides keep cycling forever; a wipe covers every change.

   Before the auction starts, each round of the loop is:
     auction slide (fullscreen only), all teams, one slide per team, ONE SLOT of players, partners
   The next round repeats it with the next slot of players, and so on. The players still to come
   are divided equally into slots (PLAYERS_PER_SLOT per slot at most).

   Once the auction is running and no player is on the block, the loop starts with a FULL VIEW
   slide (AUCTION PAUSED, or the last SOLD / UNSOLD result) and then goes on with:
     auction slide, purse remaining of every team, partners

   When the admin pins something on the broadcast controller (`pin`), only that is shown:
   team purse, teams, event info, sponsors, the last result, or the upcoming players role / category wise. */
function Deck({ event, sponsors, teams, players, pre, fullscreen, lead, pin, last }) {
  const mobile = useIsMobile();
  const per = mobile ? 4 : PLAYERS_PER_SLOT;
  const slides = [];

  if (pin) {
    switch (pin.mode) {
      case 'purse':
        if (teams.length) slides.push({ t: 'purse', ms: 9000 });
        break;
      case 'teams':
        if (teams.length) {
          slides.push({ t: 'teams', ms: 10000 });
          teams.forEach((tm, i) => slides.push({ t: 'team', team: tm, i, ms: 8000 }));
        }
        break;
      case 'event':
        slides.push({ t: 'id', ms: 11000 });
        break;
      case 'sponsors':
        if (sponsors.length) {
          slides.push({ t: 'partners', ms: 9000 });
          sponsors.forEach(s => slides.push({ t: 'sp', s, ms: 7500 }));
        }
        break;
      case 'result':
        if (last) slides.push({ t: 'result', lead: { t: 'result', last }, ms: 9000 });
        break;
      case 'players': {
        const by = pin.playersBy || 'role';
        const groups = new Map();
        players.filter(p => p.status === 'Available' && p.inAuction !== false).forEach(p => {
          const k = groupOf(p, by);
          if (!groups.has(k)) groups.set(k, []);
          groups.get(k).push(p);
        });
        const names = pin.playersValue ? [pin.playersValue] : [...groups.keys()];
        names.forEach(name => {
          const g = groups.get(name) || [];
          chunkEqual(g, per).forEach(c => slides.push({ t: 'players', from: c.from, list: c.list, total: g.length, title: `Upcoming players, ${name}`, ms: 9500 }));
        });
        break;
      }
      default: break;
    }
  } else {
    const avail = pre ? players.filter(p => p.status === 'Available' && p.inAuction !== false) : [];
    const slotCount = avail.length ? Math.ceil(avail.length / per) : 0;
    const size = slotCount ? Math.ceil(avail.length / slotCount) : 0;     // equal slots
    const rounds = Math.max(1, slotCount);
    for (let r = 0; r < rounds; r++) {
      if (lead) slides.push({ t: lead.t, lead, ms: 9000 });               // paused / last result, full view
      if (fullscreen || lead) slides.push({ t: 'id', ms: 11000 });
      if (pre && teams.length) {
        slides.push({ t: 'teams', ms: 10000 });                                          // all teams on one slide
        teams.forEach((tm, i) => slides.push({ t: 'team', team: tm, i, ms: 8000 }));     // then one slide per team
      }
      if (slotCount) {
        const list = avail.slice(r * size, (r + 1) * size);
        if (list.length) slides.push({ t: 'players', from: r * size, list, total: avail.length, ms: 9500 });
      }
      if (!pre && teams.length) slides.push({ t: 'purse', ms: 9000 });
      if (sponsors.length) {
        slides.push({ t: 'partners', ms: 9000 });
        sponsors.forEach(s => slides.push({ t: 'sp', s, ms: 7500 }));
      }
    }
  }

  const n = slides.length;
  const [tick, setTick] = useState(0);
  const [shown, wipe] = useSwap(tick);
  useEffect(() => {
    if (n < 2) return;                      // a single slide just stays on screen
    const id = setTimeout(() => setTick(x => x + 1), slides[tick % n].ms);
    return () => clearTimeout(id);
  }, [tick, n]); // eslint-disable-line
  const cur = n ? slides[shown % n] : null;
  if (!cur) {
    return (
      <div className="deck"><div className="wait">
        <div className="wait-ic"><Icon name="clock" size={26} /></div>
        <b>{pin ? 'Nothing to show for this selection' : 'Waiting for the next player'}</b>
      </div></div>
    );
  }
  const idx = shown % n;
  return (
    <div className="deck" style={{ '--base': wipe ? WIPE_REVEAL_S : '.05s' }}>
      {wipe > 0 && <Wipe key={wipe} />}
      <FitSlide key={shown}>
        {cur.t === 'pause' && <PauseSlide player={cur.lead.player} bid={cur.lead.bid} teamName={cur.lead.teamName} />}
        {cur.t === 'result' && <ResultSlide last={cur.lead.last} />}
        {cur.t === 'id' && <IdentitySlide event={event} players={players} teams={teams} />}
        {cur.t === 'players' && <PlayersSlide list={cur.list} from={cur.from} total={cur.total} title={cur.title} />}
        {cur.t === 'teams' && <TeamsSlide teams={teams} />}
        {cur.t === 'team' && <TeamSlide team={cur.team} index={cur.i} total={teams.length} />}
        {cur.t === 'purse' && <PurseSlide teams={teams} />}
        {cur.t === 'partners' && <PartnersSlide sponsors={sponsors} />}
        {cur.t === 'sp' && <SponsorSlide s={cur.s} />}
      </FitSlide>
      {n > 1 && (
        <div className="deck-dots">
          {n <= 14 ? slides.map((_, k) => <i key={k} className={k === idx ? 'on' : ''} />) : <span>{idx + 1} / {n}</span>}
        </div>
      )}
    </div>
  );
}

/* full view slide: the last sold or unsold player (stays in the loop until the next player is on the block) */
function ResultSlide({ last }) {
  const sold = last.status === 'Sold';
  const team = last.currentBidTeam;
  const teamName = last.currentBidTeamName || team?.name || team?.shortName;
  const base = last.basePrice ?? last.player?.basePrice;
  const player = last.player || {};
  const tc = team?.color || '#1e5bd8';
  const vars = sold
    ? { '--tc': tc, '--pn1': `color-mix(in srgb, ${tc} 62%, #060b1c)`, '--pn2': `color-mix(in srgb, ${tc} 28%, #060b1c)` }
    : { '--tc': '#c8283c', '--pn1': '#3a0f19', '--pn2': '#141a30' };
  return (
    <div className={`fv ${sold ? 'sold' : 'unsold'}`} style={vars}>
      <div className="pnwrap"><div className="pn"><PlayerPhoto player={player} color="#fff" /></div></div>
      <div className="ov-body">
        <div className="res-title rv" style={{ '--d': '.05s' }}>{sold ? 'LAST SOLD' : 'LAST UNSOLD'}</div>
        <i className="rule rv" style={{ '--d': '.12s' }} />
        <div className={`ov-name rv${dv(player.name)}`} style={{ '--d': '.18s', fontSize: 'clamp(2.2rem,5vw,5.6rem)' }}>{player.name}</div>
        {sold ? (
          <>
            <div className="res-to rv" style={{ '--d': '.28s' }}>Sold to</div>
            <div className="res-team rv" style={{ '--d': '.34s' }}>
              <div className="vp-tlogo" style={{ background: team?.color || '#172038' }}>{team?.logo ? <img src={team.logo} alt="" /> : team?.shortName}</div>
              <span className={dv(teamName).trim()}>{teamName}</span>
            </div>
            <div className="res-lbl rv" style={{ '--d': '.44s' }}>Final price</div>
            <div className="res-price rv" style={{ '--d': '.5s' }}>{formatCurrency(last.currentBid)}</div>
            {team?.remainingBudget != null && <div className="res-sub rv" style={{ '--d': '.6s' }}>Purse left {formatCurrency(team.remainingBudget)}</div>}
          </>
        ) : (
          <>
            <div className="res-sub rv" style={{ '--d': '.28s' }}>No team placed a bid</div>
            {base != null && <div className="res-lbl rv" style={{ '--d': '.36s' }}>Base price</div>}
            {base != null && <div className="res-price rv" style={{ '--d': '.42s' }}>{formatCurrency(base)}</div>}
          </>
        )}
      </div>
    </div>
  );
}

/* full view slide while the auction is paused */
function PauseSlide({ player, bid, teamName }) {
  return (
    <div className="slide ps-slide">
      <div className="ps-icon rv" style={{ '--d': '.05s' }} aria-hidden="true"><i /><i /></div>
      <div className="ps-title rv" style={{ '--d': '.12s' }}>Auction paused</div>
      <i className="rule rv" style={{ '--d': '.2s' }} />
      <div className="id-desc rv" style={{ '--d': '.26s' }}>We will be back shortly</div>
      {player && (
        <div className="ps-player rv" style={{ '--d': '.34s' }}>
          <small>On the block</small>
          <b className={dv(player.name).trim()}>{player.name}</b>
          {bid != null && teamName && <span>{formatCurrency(bid)}, {teamName}</span>}
        </div>
      )}
    </div>
  );
}

/* the stage that fills the page whenever no player is being bid for.
   While paused, or after a player was sold / unsold, the loop opens with a full view slide.
   When the admin pinned a slide on the broadcast controller (`pin`), only that slide is shown. */
function Stage({ event, sponsors, teams, players, last, fullscreen, paused, player, bid, teamName, pre, pin }) {
  const [shownPin, pinWipe] = useSwap(pin);
  const lead = shownPin ? null : paused
    ? { t: 'pause', player, bid, teamName }
    : last && !pre ? { t: 'result', last } : null;
  const label = shownPin ? 'Live broadcast' : paused ? 'Auction paused' : pre ? 'Auction starts soon' : 'Next player coming up';
  const pinKey = shownPin ? `${shownPin.mode}|${shownPin.playersBy}|${shownPin.playersValue}|${shownPin.rev}` : '';
  return (
    <div className="stg">
      <Scene />
      <div className="stg-top"><span className="stg-pill"><span className="dot" style={{ background: 'var(--gold)', boxShadow: 'none' }} />{label}</span></div>
      <Deck key={pinKey} event={event} sponsors={sponsors} teams={teams} players={players} pre={pre} fullscreen={fullscreen} lead={lead} pin={shownPin} last={last} />
      {pinWipe > 0 && <Wipe key={`w-${pinWipe}`} />}
    </div>
  );
}

/* ───────────────────────── page ───────────────────────── */

function ViewerMain({ token }) {
  useInjectedStyles();

  const rootRef = useRef(null);
  const [theme, setTheme] = useState(() => {
    try { const t = localStorage.getItem('vp-theme'); if (t) return t; } catch { }
    return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  });
  const isPopout = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('popout') === '1';

  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [popup, setPopup] = useState(null);
  const [tab, setTab] = useState('teams');
  const [fullscreen, setFullscreen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [installEvt, setInstallEvt] = useState(null);

  const cinematic = fullscreen && (!CINEMA_NEEDS_POPOUT || isPopout);
  const cinemaRef = useRef(false);
  cinemaRef.current = cinematic;
  const loadedRef = useRef(false);
  const seenRef = useRef(new Set());
  const prevStatusRef = useRef(null);
  const shownPopupRef = useRef(null);
  /* what the admin pinned on the broadcast controller (auto = the regular loop) */
  const [bc, setBc] = useState({ mode: 'auto', playersBy: 'role', playersValue: '', override: false, rev: 0 });

  /* theme: persist + sync browser UI colour */
  useEffect(() => {
    try { localStorage.setItem('vp-theme', theme); } catch { }
    let m = document.querySelector('meta[name=theme-color]');
    if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m); }
    m.content = theme === 'light' ? '#ffffff' : '#131a28';
  }, [theme]);

  /* PWA install prompt (needs a web manifest with display: standalone) */
  useEffect(() => {
    const h = e => { e.preventDefault(); setInstallEvt(e); };
    window.addEventListener('beforeinstallprompt', h);
    return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);
  const install = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; setInstallEvt(null); };

  /* fullscreen: real Fullscreen API, kept in sync with Esc */
  useEffect(() => {
    const onFs = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else if (rootRef.current?.requestFullscreen) rootRef.current.requestFullscreen().catch(() => setFullscreen(true));
    else setFullscreen(f => !f);
  };
  useEffect(() => {
    const k = e => { if (e.key === 'Escape' && !document.fullscreenElement) setFullscreen(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  /* pop out into its own app-style window */
  const popOut = () => {
    const w = 1240, h = 780;
    const left = Math.max(0, (window.screen.availWidth - w) / 2);
    const top = Math.max(0, (window.screen.availHeight - h) / 2);
    const url = new URL(window.location.href);
    url.searchParams.set('popout', '1');
    const win = window.open(url.toString(), `auction-viewer-${token}`, `popup=yes,width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=no`);
    if (win) win.focus();
  };

  const fetchData = useCallback(async () => {
    try {
      const d = await api.getEventLive(token);
      const curr = d.currentSession;
      const st = v => String(v || '').toLowerCase();
      /* Results are read from the live session AND from the newest history entry, so the
         screen still appears when the server clears the session right after a sale. */
      const resultOf = it => (it?.player?._id && ['sold', 'unsold'].includes(st(it.status)))
        ? { key: `${it._id ?? it.player._id}:${st(it.status)}`, it } : null;
      const cands = [resultOf(curr), resultOf(d.history?.[0])].filter(Boolean);
      if (!loadedRef.current) {
        cands.forEach(c => seenRef.current.add(c.key));
      } else {
        const fresh = cands.find(c => !seenRef.current.has(c.key));
        if (fresh) {
          cands.forEach(c => seenRef.current.add(c.key));
          const it = fresh.it;
          setPopup(st(it.status) === 'sold'
            ? { type: 'sold', player: it.player, price: it.currentBid, team: it.currentBidTeam, teamName: it.currentBidTeamName || it.currentBidTeam?.name }
            : { type: 'unsold', player: it.player, base: it.basePrice ?? it.player?.basePrice ?? it.currentBid });
        }
      }
      /* every result already in the history counts as seen, so removing a sale (player reset)
         can never make an older result pop up again */
      (d.history || []).forEach(h => { const r = resultOf(h); if (r) seenRef.current.add(r.key); });
      loadedRef.current = true;
      prevStatusRef.current = curr?.status ?? null;
      setData(d);
      setLastUpdated(new Date());
      setError(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  /* sponsors: loaded once, refreshed every minute */
  const [sponsors, setSponsors] = useState([]);
  useEffect(() => {
    let alive = true;
    const load = () => api.getSponsors({ token }).then(r => { if (alive) setSponsors(Array.isArray(r) ? r : []); }).catch(() => { });
    load();
    const id = setInterval(load, 60000);
    return () => { alive = false; clearInterval(id); };
  }, [token]);

  /* broadcast controller: what the admin pinned on the screen (ignored when the endpoint is not there) */
  useEffect(() => {
    let alive = true;
    const load = () => broadcastApi.get(token)
      .then(r => { if (alive && r && r.mode) setBc(prev => (JSON.stringify(prev) === JSON.stringify(r) ? prev : r)); })
      .catch(() => { });
    load();
    const id = setInterval(load, 2500);
    return () => { alive = false; clearInterval(id); };
  }, [token]);

  const dataRef = useRef(null);
  dataRef.current = data;
  const connected = useViewerLive({ token, dataRef, setData, refetch: fetchData });   // live updates by socket
  useEffect(() => {
    fetchData();
    const id = setInterval(fetchData, connected ? 20000 : 3000);   // slow safety check while the socket works
    return () => clearInterval(id);
  }, [fetchData, connected]);

  useEffect(() => {
    if (data?.event?.name) document.title = `${data.event.name}, Live auction`;
  }, [data?.event?.name]);

  /* Reveal: when a player goes on the bid, a wipe sweeps over the stage and the live view is swapped in
     while the wipe covers the screen, then its parts slide in one after another. */
  const cs = data?.currentSession;
  const liveKey = cs?.player?._id && cs.status !== 'Paused' ? cs.player._id : 'stage';
  const [shownKey, setShownKey] = useState(null);
  const [stageWipe, setStageWipe] = useState(0);
  useEffect(() => {
    if (!data) return;
    if (shownKey === null) { setShownKey(liveKey); return; }      // first load: no transition
    if (shownKey === liveKey) return;
    if (liveKey === 'stage') { setShownKey('stage'); return; }    // leaving the bid: switch straight away
    setStageWipe(w => w + 1);
    const t = setTimeout(() => setShownKey(liveKey), WIPE_SWAP_MS);
    return () => clearTimeout(t);
  }, [liveKey, shownKey, !!data]); // eslint-disable-line

  const shell = children => (
    <div className="vp" data-theme={theme} ref={rootRef} style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 24 }}>
      {children}
    </div>
  );

  if (loading) return shell(
    <div>
      <div style={{ width: 54, height: 54, borderRadius: '50%', border: '3px solid var(--line2)', borderTopColor: 'var(--bid)', margin: '0 auto 16px', animation: 'vpSpin .8s linear infinite' }} />
      <div style={{ color: 'var(--muted)' }}>Loading auction</div>
    </div>
  );

  if (error || !data) return shell(
    <div>
      <div style={{ width: 54, height: 54, borderRadius: '50%', background: 'var(--bad-bg)', color: 'var(--bad)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}><Icon name="x" size={24} /></div>
      <h2 style={{ fontFamily: 'var(--disp)', fontSize: '2rem', marginBottom: 6 }}>Auction not found</h2>
      <p style={{ color: 'var(--muted)' }}>The link with token <b style={{ color: 'var(--text)' }}>{token}</b> is invalid or has expired. Ask the organiser for a new link.</p>
    </div>
  );

  const { event, teams, players, currentSession: sess, history, stats } = data;
  const status = sess?.status;
  const done = status === 'Sold' || status === 'Unsold';
  const live = !!sess && !done;
  const paused = status === 'Paused';
  const p = sess?.player;
  const pinned = bc.mode !== 'auto';
  /* the bidding screen has priority, unless the admin chose to override it on the controller page */
  const showLive = !!p && !paused && (shownKey ?? liveKey) !== 'stage' && !(pinned && bc.override);
  const roleColor = p ? (ROLE_COLORS[p.role] || '#f5a623') : '#f5a623';
  const count = s => players.filter(x => x.status === s).length;
  const details = p ? [
    p.battingStyle, p.bowlingStyle, p.nationality, p.category, p.age && `Age ${p.age}`,
  ].filter(Boolean) : [];

  /* ── render helpers (functions, not components, so scroll position survives polling) ── */

  const renderTeams = () => (
    <div className="vp-teams">
      {teams.map(t => {
        const spent = t.budget - t.remainingBudget;
        const pct = Math.min(100, Math.round((spent / t.budget) * 100));
        return (
          <div key={t._id} className="vp-team">
            <div className="vp-team-top">
              <div className="vp-tlogo" style={{ background: t.logo ? 'transparent' : (t.color || 'var(--surface)') }}>
                {t.logo ? <img src={t.logo} alt={t.name} /> : t.shortName}
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="vp-team-name">{t.name}</div>
                <div className="vp-team-meta">{t.players.length} players, {pct}% spent</div>
              </div>
              <div className={`vp-team-purse${pct > 80 ? ' low' : ''}`}>{formatCurrency(t.remainingBudget)}</div>
            </div>
            <div className="vp-track"><i style={{ width: `${pct}%`, background: t.color || 'var(--bid)' }} /></div>
            {t.players.length > 0 ? (
              <div className="vp-mini">
                {t.players.map(pl => (
                  <span key={pl._id}>
                    <i style={{ background: ROLE_COLORS[pl.role] || '#64748b' }} />{pl.name}
                    {pl.soldPrice != null && <em>{formatCurrency(pl.soldPrice)}</em>}
                  </span>
                ))}
              </div>
            ) : <div className="vp-team-meta">No players yet</div>}
          </div>
        );
      })}
    </div>
  );

  const renderRecent = () => history.length === 0
    ? <div className="vp-empty">No players have gone under the hammer yet</div>
    : history.slice(0, 25).map(h => (
      <div key={h._id} className="vp-row">
        <div className="vp-av">{h.player?.imageUrl ? <img src={h.player.imageUrl} alt="" /> : initials(h.player?.name)}</div>
        <div className="vp-row-main"><b>{h.player?.name}</b><small>{h.player?.role}</small></div>
        {h.status === 'Sold'
          ? <div className="vp-row-end"><b>{formatCurrency(h.currentBid)}</b><small>{h.currentBidTeam?.name || h.currentBidTeam?.shortName}</small></div>
          : <span className="vp-pill unsold">Unsold</span>}
      </div>
    ));

  const renderAll = () => (
    <>
      <div style={{ display: 'flex', gap: 6, padding: '10px 12px', borderBottom: '1px solid var(--line)', flexWrap: 'wrap' }}>
        <span className="vp-pill sold">{count('Sold')} sold</span>
        <span className="vp-pill available">{count('Available')} available</span>
        <span className="vp-pill unsold">{count('Unsold')} unsold</span>
      </div>
      {players.map(pl => {
        const rc = ROLE_COLORS[pl.role] || '#64748b';
        return (
          <div key={pl._id} className="vp-row">
            <div className="vp-av" style={{ background: `${rc}22`, color: rc }}>{pl.imageUrl ? <img src={pl.imageUrl} alt={pl.name} /> : initials(pl.name)}</div>
            <div className="vp-row-main"><b>{pl.name}</b><small>{pl.role}</small></div>
            {pl.status === 'Sold'
              ? <div className="vp-row-end"><b>{formatCurrency(pl.soldPrice)}</b><small>{pl.team?.name || pl.team?.shortName}</small></div>
              : <span className={`vp-pill ${pl.status.toLowerCase()}`}>{pl.status}</span>}
          </div>
        );
      })}
    </>
  );

  const renderPanel = () => (
    <div className="vp-scroll">
      {tab === 'teams' && renderTeams()}
      {tab === 'recent' && renderRecent()}
      {tab === 'all' && renderAll()}
    </div>
  );

  const renderTabs = cls => (
    <div className={cls} role="tablist">
      {[['teams', 'Teams'], ['recent', 'Recent'], ['all', 'Players']].map(([id, label]) => (
        <button key={id} role="tab" aria-selected={tab === id} className={`vp-tab${tab === id ? ' on' : ''}`} onClick={() => setTab(id)}>{label}</button>
      ))}
    </div>
  );

  const renderBid = () => {
    const sold = status === 'Sold';
    const unsold = status === 'Unsold';
    const bt = sess.currentBidTeam;
    return (
      <div className={`vp-bid rv${sold ? ' sold' : unsold ? ' unsold' : ''}`} style={{ '--d': '.3s' }}>
        <div>
          <div className="vp-bid-label">{sold ? 'Sold for' : unsold ? 'Unsold at base price' : sess.currentBidTeam ? 'Current bid' : 'Base price'}</div>
          <div className="vp-bid-amt" key={sess.currentBid}>{formatCurrency(unsold ? p.basePrice : sess.currentBid)}</div>
        </div>
        {unsold ? (
          <div className="vp-bidder"><div><b>No bids received</b></div></div>
        ) : sess.currentBidTeamName ? (
          <div className="vp-bidder">
            <div className="vp-tlogo" style={{ background: bt?.color || 'var(--surface2)' }}>{bt?.logo ? <img src={bt.logo} alt="" /> : bt?.shortName}</div>
            <div>
              <small>{sold ? 'Acquired by' : 'Leading team'}</small>
              <b className={dv(sess.currentBidTeamName).trim()}>{sess.currentBidTeamName}</b>
              <small>{sold && bt?.remainingBudget != null ? `Purse left ${formatCurrency(bt.remainingBudget)}` : `${nBids} bid${nBids === 1 ? '' : 's'}`}</small>
            </div>
          </div>
        ) : <small style={{ color: 'var(--muted)', fontSize: 'clamp(13px,1.3vw,18px)' }}>Waiting for the first bid</small>}
      </div>
    );
  };

  const toggle = () => setTheme(t => (t === 'dark' ? 'light' : 'dark'));
  const nums = statList(p?.stats);
  const nBids = sess?.bidsCount ?? sess?.bids?.length ?? 0;
  const bidRows = sess?.bids?.length ? [...sess.bids].reverse().slice(0, 5) : [];
  const pre = !sess && history.length === 0 && (stats.sold + stats.unsold) === 0;   // the auction has not started yet

  const toolsJsx = (
    <div className="vp-tools">
      <div className={`vp-live${live && !paused ? '' : ' idle'}`}>
        {live && !paused && <span className="dot" />}
        {paused ? 'Paused' : live ? 'Live' : 'Not live'}
      </div>
      {!fullscreen && <div className="vp-clock">{lastUpdated?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div>}
      {!fullscreen && installEvt && !isPopout && <button className="vp-ibtn vp-hide-m" onClick={install} title="Install as app" aria-label="Install as app"><Icon name="install" /></button>}
      {!fullscreen && !isPopout && <button className="vp-ibtn vp-hide-m" onClick={popOut} title="Open in separate window" aria-label="Open in separate window"><Icon name="popout" /></button>}
      <button className="vp-ibtn" onClick={toggleFullscreen} title={fullscreen ? 'Exit full screen' : 'Full screen'} aria-label="Full screen"><Icon name={fullscreen ? 'shrink' : 'expand'} /></button>
      <ThemeBtn />
    </div>
  );

  return (
    <ThemeCtx.Provider value={{ theme, toggle }}>
      <WipeCtx.Provider value={{ logo: event.logo, video: event.transitionUrl }}>
        <div className={`vp${fullscreen ? ' fs' : ''}${isPopout ? ' popout' : ''}`} data-theme={theme} data-wipe={getTheme(event.themeId).wipe}
          data-layout={getTheme(event.themeId).layout}
          ref={rootRef} style={{ '--rc': roleColor, ...themeVars(event.themeId, theme) }}>
          {fullscreen && <Scene />}

          {popup && cinematic && <ResultOverlay key={`${popup.player._id}-${popup.type}`} popup={popup} onDismiss={() => setPopup(null)} />}

          {fullscreen ? (
            /* no header in fullscreen: only a small floating bar (shows on hover) with exit, theme and live status */
            <div className="fs-tools">{toolsJsx}</div>
          ) : (
            <>
              <header className="vp-head">
                <div className="vp-brand">
                  <i className="vp-mark" />
                  <div className="vp-kicker">Live auction{event.season ? `, season ${event.season}` : ''}<b className={dv(event.name).trim()}>{event.name}</b></div>
                </div>
                {toolsJsx}
              </header>
              <section className={`vp-hero${p ? ' compact' : ''}`}>
                <div className="vp-hero-banner">
                  {event.logo
                    ? <Banner src={event.logo} alt={event.name} mh={p ? '84px' : 'clamp(140px,28vh,320px)'} mw={p ? 'min(440px,42vw)' : '100%'} />
                    : <div className="vp-logo" style={{ width: 72, height: 72 }}><Icon name="bat" size={34} /></div>}
                </div>
                <div className="vp-hero-text">
                  <div className={`vp-hero-name${dv(event.name)}`}>{event.name}</div>
                  {(event.season || event.description) && <div className="vp-hero-meta">{[event.season && `Season ${event.season}`, event.description].filter(Boolean).join(', ')}</div>}
                </div>
              </section>
              <section className="vp-strip" aria-label="Auction progress">
                {[['Sold', stats.sold, 'var(--ok)'], ['Unsold', stats.unsold, 'var(--bad)'], ['Available', stats.available, 'var(--gold)'], ['Total', stats.total, 'var(--accent)']].map(([l, v, c]) => (
                  <div key={l} className="vp-stat" style={{ '--c': c }}><b>{v}</b><span>{l}</span></div>
                ))}
              </section>
            </>
          )}

          <main className="vp-main">
            {popup && !cinematic && <ResultPopup popup={popup} onDismiss={() => setPopup(null)} />}
            <div className="vp-stage" style={{ '--base': stageWipe > 0 ? WIPE_STAGE_S : '0s' }}>
              {stageWipe > 0 && <Wipe key={stageWipe} />}
              {showLive ? (
                <>
                  <div className="vp-photo rv" style={{ '--d': '0s' }} key={`ph-${p._id}`}>
                    <PlayerPhoto player={p} color="#fff" />
                    {live && <div className="vp-badge live"><span className="dot" />Bidding live</div>}
                    {status === 'Sold' && <div className="vp-badge sold"><Icon name="check" size={13} />Sold</div>}
                    {status === 'Unsold' && <div className="vp-badge unsold"><Icon name="x" size={13} />Unsold</div>}
                    <div className="vp-cap"><span style={{ color: roleColor, borderColor: roleColor }}>{p.role}</span><b className={dv(p.name).trim()}>{p.name}</b></div>
                  </div>
                  <div className="vp-info rv" style={{ '--d': '.1s' }} key={`in-${p._id}`}>
                    <div className="vp-id rv" style={{ '--d': '.2s' }}>
                      <span className="vp-role" style={{ color: roleColor }}>{p.role}</span>
                      <div className={`vp-name${dv(p.name)}`}>{p.name}</div>
                      {details.length > 0 && <div className="vp-sub">{details.join(', ')}</div>}
                    </div>
                    {details.length > 0 && <div className="vp-sub vp-m-sub" style={{ marginTop: -6 }}>{details.join(', ')}</div>}
                    <div className="rv" style={{ '--d': '.3s' }}>{renderBid()}</div>
                    {bidRows.length > 0 && (
                      <div className="rv" style={{ '--d': '.4s' }}>
                        <div className="vp-sec">Latest bids</div>
                        <div className="vp-hist">
                          {bidRows.map((b, i) => (
                            <div key={`${b.teamName}-${b.amount}-${i}`} className={`vp-hist-row${i === 0 ? ' top' : ''}`}><span className={dv(b.teamName).trim()}>{b.teamName}</span><span>{formatCurrency(b.amount)}</span></div>
                          ))}
                        </div>
                      </div>
                    )}
                    {nums.length > 0 && (
                      <div className="rv" style={{ '--d': '.5s' }}>
                        <div className="vp-sec">Career record</div>
                        <div className="vp-numbers">{nums.map(n => <div key={n.label} className="vp-num" style={{ '--sc': n.color }}><b>{n.val}</b><span>{n.label}</span></div>)}</div>
                      </div>
                    )}
                    {p.basePrice != null && !bidRows.length && <div className="vp-sub" style={{ marginTop: 0 }}>Base price {formatCurrency(p.basePrice)}</div>}
                  </div>
                </>
              ) : (
                <Stage
                  event={event} sponsors={sponsors} teams={teams} players={players} stats={stats}
                  last={history[0]} fullscreen={fullscreen} paused={paused} player={p} pre={pre} pin={pinned ? bc : null}
                  bid={sess?.currentBidTeamName ? sess.currentBid : null} teamName={sess?.currentBidTeamName}
                />
              )}
            </div>

            {!fullscreen && (
              <aside className="vp-side" aria-label="Teams and players">
                {renderTabs('vp-tabs')}
                {renderPanel()}
              </aside>
            )}
          </main>

          {!fullscreen && !isPopout && <div className="vp-foot">मा. श्री. पवन पाटणे यांच्या सहकार्याने ❤️</div>}

          {!fullscreen && (
            <>
              <nav className="vp-dock" aria-label="Quick actions">
                <button className={panelOpen ? 'on' : ''} onClick={() => setPanelOpen(true)}><Icon name="teams" size={17} />Teams</button>
                <button className={chatOpen ? 'on' : ''} onClick={() => { setChatOpen(o => !o); setUnread(0); }}>
                  <Icon name="chat" size={17} />Chat
                  {!chatOpen && unread > 0 && <b className="bdg">{unread > 9 ? '9+' : unread}</b>}
                </button>
              </nav>

              {panelOpen && (
                <>
                  <div className="vp-backdrop" onClick={() => setPanelOpen(false)} />
                  <div className="vp-sheet" role="dialog" aria-label="Teams and players">
                    <div className="vp-handle" />
                    {renderTabs('vp-tabs')}
                    {renderPanel()}
                  </div>
                </>
              )}

              <button className="vp-fab" aria-label={chatOpen ? 'Close chat' : 'Open live chat'} onClick={() => { setChatOpen(o => !o); setUnread(0); }}>
                <Icon name={chatOpen ? 'x' : 'chat'} size={22} />
                {!chatOpen && unread > 0 && <b>{unread > 9 ? '9+' : unread}</b>}
              </button>
              <div className={`vp-chat${chatOpen ? '' : ' closed'}`}>
                <div className="vp-handle" onClick={() => setChatOpen(false)} style={{ cursor: 'pointer' }} />
                <div className="vp-chat-in">
                  <ChatPanel token={token} guestName={undefined} onNewMessage={() => { if (!chatOpen) setUnread(c => c + 1); }} />
                </div>
              </div>
            </>
          )}
        </div>
      </WipeCtx.Provider>
    </ThemeCtx.Provider>
  );
}

/* The viewer address also carries the two public pages, with an address shaped like an auction link:
   /viewer/TEAMPORT   -> team portal (login with the team code)
   /viewer/<8 chars>  -> a player registration link, or the live auction viewer when it is an auction token */
function ViewerOrRegister({ token }) {
  const [kind, setKind] = useState('check');
  useEffect(() => {
    let alive = true;
    api.getRegisterInfo(String(token).toUpperCase())
      .then(() => alive && setKind('register'))
      .catch(() => alive && setKind('viewer'));      // not a registration link: the normal viewer
    return () => { alive = false; };
  }, [token]);
  if (kind === 'check') return <div style={{ minHeight: '100vh', background: '#060a14' }} />;
  if (kind === 'register') return <RegisterPage token={String(token).toUpperCase()} />;
  return <ViewerMain token={token} />;
}

export default function ViewerPage({ token }) {
  const t = String(token || '').toUpperCase();
  if (t === 'TEAMPORT' || t === 'TEAM') return <TeamPortal />;
  if (t === 'AUCTDESK') return <AuctioneerPortal />;
  if (/^REGISTER-/.test(t)) return <RegisterPage token={t.replace(/^REGISTER-/, '')} />;
  return <ViewerOrRegister token={token} />;
}