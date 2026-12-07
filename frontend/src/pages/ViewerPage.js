import { useEffect, useState, useRef, useCallback } from 'react';
import { api, formatCurrency, ROLE_COLORS, sponsorImg } from '../utils/api';
import { ANNOUNCE_SECONDS } from '../utils/announce';
import ChatPanel from '../components/ChatPanel.jsx';
import TeamPortal from './TeamPortal.jsx';
import RegisterPage from './RegisterPage.jsx';

/* ───────────────────────── helpers ───────────────────────── */

const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* canvas confetti: one element, ~150 particles, burst + rain, gravity, drag, sway, 3D flip.
   Returns a cancel function. */
function spawnConfetti(container, { count = 150 } = {}) {
  if (!container || reducedMotion()) return () => {};
  const small = window.innerWidth < 860;
  const dpr = Math.min(window.devicePixelRatio || 1, small ? 1 : 1.5);
  const W = container.clientWidth, H = container.clientHeight;
  const cv = document.createElement('canvas');
  cv.width = W * dpr; cv.height = H * dpr;
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:6';
  container.appendChild(cv);
  const ctx = cv.getContext('2d');
  ctx.scale(dpr, dpr);
  const colors = ['#fbbf24', '#34d399', '#38bdf8', '#fb923c', '#f87171', '#a78bfa', '#ffffff'];
  const total = small ? Math.round(count * 0.5) : count;
  const parts = Array.from({ length: total }, (_, i) => {
    const burst = i < total * 0.45;
    return {
      x: burst ? W * (0.25 + Math.random() * 0.3) : Math.random() * W,
      y: burst ? H * 0.5 : -20 - Math.random() * H * 0.5,
      vx: burst ? (Math.random() - 0.3) * 16 : (Math.random() - 0.5) * 2.5,
      vy: burst ? -(7 + Math.random() * 10) : 1 + Math.random() * 2.5,
      w: 6 + Math.random() * 8, h: 3 + Math.random() * 5,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.3,
      ph: Math.random() * 6.28, vp: 0.05 + Math.random() * 0.12,
      sway: Math.random() * 6.28, c: colors[i % colors.length],
    };
  });
  let raf, alive = true, last = performance.now();
  const step = now => {
    if (!alive) return;
    const dt = Math.min(2.5, (now - last) / 16.67);
    last = now;
    ctx.clearRect(0, 0, W, H);
    let left = 0;
    for (const p of parts) {
      if (p.y > H + 30) continue;
      left++;
      p.vy = Math.min(p.vy + 0.2 * dt, 5.5);      // gravity, capped at terminal velocity
      p.vx *= Math.pow(0.985, dt);                // air drag
      p.sway += 0.04 * dt;
      p.x += (p.vx + Math.sin(p.sway) * 0.8) * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.ph += p.vp * dt;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, Math.cos(p.ph));               // flutter / flip
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (left) raf = requestAnimationFrame(step); else cv.remove();
  };
  raf = requestAnimationFrame(step);
  return () => { alive = false; cancelAnimationFrame(raf); cv.remove(); };
}

/* keeps a value mounted for `exitMs` after it becomes null, so an exit animation can play */
function useExitable(value, exitMs = 600) {
  const [shown, setShown] = useState(value);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (value) { setShown(value); setLeaving(false); return; }
    if (!shown) return;
    setLeaving(true);
    const t = setTimeout(() => { setShown(null); setLeaving(false); }, exitMs);
    return () => clearTimeout(t);
  }, [value]); // eslint-disable-line
  return [shown, leaving];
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
  teams: 'M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 3v18',
  bat: 'M4 20l10-10M14 10l6-6',
};
const Icon = ({ name, size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={ICONS[name]} />
  </svg>
);

const statList = s => !s ? [] : [
  s.matches > 0 && { label: 'Matches', val: s.matches, color: '#cbd5e1', lc: '#334155' },
  s.runs > 0 && { label: 'Runs', val: s.runs, color: '#60a5fa', lc: '#1e5bd8' },
  s.wickets > 0 && { label: 'Wickets', val: s.wickets, color: '#f87171', lc: '#c81e3a' },
  s.average > 0 && { label: 'Average', val: s.average, color: '#ffb81c', lc: '#b45309' },
  s.strikeRate > 0 && { label: 'Strike rate', val: s.strikeRate, color: '#fb923c', lc: '#ea580c' },
  s.economy > 0 && { label: 'Economy', val: s.economy, color: '#a78bfa', lc: '#6d28d9' },
].filter(Boolean);

const RESULT_MS = 7000;
/* Cinematic mode runs only in the pop-out window while fullscreen.
   Set to false to also run it in a normal tab when fullscreen. */
const CINEMA_NEEDS_POPOUT = true;

/* ───────────────────────── styles ───────────────────────── */

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,600;0,700;0,800;1,700;1,800&family=Inter:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@500;600;700;800&display=swap');
.vp,.vp *,.vp *::before,.vp *::after{box-sizing:border-box}
.vp{
  --disp:'Barlow Condensed','Noto Sans Devanagari','Nirmala UI','Mangal','Arial Narrow',sans-serif;--body:'Inter','Noto Sans Devanagari','Nirmala UI',system-ui,sans-serif;
  --r:16px;--r-sm:10px;--sab:env(safe-area-inset-bottom,0px);--sat:env(safe-area-inset-top,0px);
  --navy:#0b1b4d;--blue:#1e5bd8;--orange:#f58220;--gold:#ffb81c;
  --bg:#060d24;--surface:#0d1a40;--surface2:#142456;--line:rgba(255,255,255,.09);--line2:rgba(255,255,255,.18);
  --text:#eaf0fb;--muted:#9fb0d6;--faint:#6a7ba3;
  --ok:#34d399;--ok-bg:rgba(52,211,153,.12);--ok-line:rgba(52,211,153,.35);
  --bad:#f87171;--bad-bg:rgba(248,113,113,.12);--bad-line:rgba(248,113,113,.32);
  --warn:#ffb81c;--warn-bg:rgba(255,184,28,.12);--bid:#ffb81c;--rc:#ffb81c;
  --shadow:0 12px 40px rgba(0,0,0,.45);--scrim:rgba(3,7,20,.78);
  --ease-out:cubic-bezier(.22,1,.36,1);--ease-dramatic:cubic-bezier(.16,1,.3,1);--ease-std:cubic-bezier(.4,0,.2,1);
  color-scheme:dark;
}
.vp[data-theme=light]{
  --bg:#eef2f9;--surface:#ffffff;--surface2:#f1f5fc;--line:rgba(11,27,77,.1);--line2:rgba(11,27,77,.22);
  --text:#0b1b4d;--muted:#4d5f8a;--faint:#8793b3;
  --ok:#0f9d6a;--ok-bg:rgba(15,157,106,.1);--ok-line:rgba(15,157,106,.35);
  --bad:#c81e3a;--bad-bg:rgba(200,30,58,.08);--bad-line:rgba(200,30,58,.3);
  --warn:#b45309;--warn-bg:rgba(245,130,32,.14);--bid:#c2410c;
  --shadow:0 12px 36px rgba(11,27,77,.16);--scrim:rgba(11,27,77,.55);
  color-scheme:light;
}
.vp{position:relative;height:100vh;height:100dvh;display:flex;flex-direction:column;overflow:hidden;background:var(--bg);color:var(--text);font-family:var(--body);-webkit-font-smoothing:antialiased;font-size:14px}
.vp button{font-family:inherit;color:inherit}
.vp :focus-visible{outline:2px solid var(--bid);outline-offset:2px}

/* base reveal class (zero specificity so elements with their own animation still win) */
:where(.rv){animation:rvUp .8s var(--ease-out) both;animation-delay:var(--d,0s)}

@keyframes vpPulse{50%{opacity:.35}}
@keyframes vpFade{from{opacity:0}to{opacity:1}}
@keyframes vpFadeOut{to{opacity:0}}
@keyframes vpSheet{from{transform:translateY(100%)}to{transform:none}}
@keyframes vpPop{from{opacity:0;transform:scale(.94) translateY(10px)}to{opacity:1;transform:none}}
@keyframes popOut{to{opacity:0;transform:scale(.96) translateY(8px)}}
@keyframes vpSpin{to{transform:rotate(360deg)}}
@keyframes vpBump{0%{transform:scale(1)}40%{transform:scale(1.06)}100%{transform:scale(1)}}
@keyframes stSweep{from{transform:translateX(0) skewX(-18deg)}to{transform:translateX(560%) skewX(-18deg)}}
@keyframes artLeft{from{transform:translateX(-105%)}to{transform:none}}
@keyframes rvUp{from{opacity:0;transform:translateY(26px)}to{opacity:1;transform:none}}
@keyframes rvMask{from{clip-path:inset(-45% 100% -45% 0);opacity:.2}to{clip-path:inset(-45% -6% -45% 0);opacity:1}}
@keyframes rvSlam{0%{opacity:0;transform:scale(1.5);filter:blur(10px)}60%{opacity:1;filter:blur(0)}100%{transform:none;filter:none;opacity:1}}
@keyframes lineGrow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes phRise{from{opacity:0;transform:translateY(6%) scale(.9)}to{opacity:1;transform:none}}
@keyframes phKen{from{transform:scale(1)}to{transform:scale(1.05)}}
@keyframes ovIn{from{opacity:0}to{opacity:1}}
@keyframes ovOut{to{opacity:0;transform:scale(1.03)}}
@keyframes scSpin{to{transform:rotate(360deg)}}
@keyframes spGlint{0%,55%{transform:translateX(-130%)}100%{transform:translateX(130%)}}
@keyframes barDown{from{width:100%}to{width:0}}
@media (prefers-reduced-motion:reduce){
  .vp,.vp *,.vp *::before,.vp *::after,.ov,.ov *,.ov *::before,.ov *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;animation-delay:0s!important;transition-duration:.01ms!important;scroll-behavior:auto!important}
  .vp-bid-flash,.res-burst{display:none}
}

/* ── broadcast art: white stage, navy blocks, IPL accents ── */
.art{position:absolute;inset:0;z-index:0;overflow:hidden;background:linear-gradient(180deg,#ffffff,#eef3fb)}
.art i{display:block;position:absolute}
.art-hatch{inset:0;background:repeating-linear-gradient(115deg,rgba(11,27,77,.05) 0 2px,transparent 2px 24px)}
.art-l{left:0;top:0;bottom:0;clip-path:polygon(0 0,100% 0,84% 100%,0 100%);animation:artLeft 1s cubic-bezier(.22,1,.36,1) .45s both}
.art-l.e1{width:60%;background:var(--e1,var(--orange));animation-delay:.58s}
.art-l.e2{width:58.2%;background:var(--gold);animation-delay:.52s}
.art-l.main{width:56%;background:linear-gradient(160deg,var(--p1,#0b1b4d),var(--p2,#17307f))}
.art-l.main::after{content:"";position:absolute;inset:0;background:radial-gradient(70% 60% at 30% 80%,rgba(120,170,255,.42),transparent 70%),repeating-linear-gradient(115deg,rgba(255,255,255,.06) 0 2px,transparent 2px 22px)}
.st{position:absolute;inset:0;z-index:1;overflow:hidden;pointer-events:none}
.st i{position:absolute;top:-10%;bottom:-10%;left:-52%;width:46%;transform:translateX(0) skewX(-18deg);animation:stSweep 1.15s cubic-bezier(.7,0,.25,1) both}
.st i:nth-child(1){background:var(--navy)}
.st i:nth-child(2){background:var(--blue);width:34%;animation-delay:.07s}
.st i:nth-child(3){background:var(--orange);width:26%;animation-delay:.14s}
.st i:nth-child(4){background:var(--gold);width:16%;animation-delay:.21s}

.fsb{position:absolute;inset:0;z-index:0;overflow:hidden;pointer-events:none;background:linear-gradient(135deg,#050b22,#0b1b4d 62%,#0a1640)}
.fsb-hatch{position:absolute;inset:0;background:repeating-linear-gradient(115deg,rgba(255,255,255,.035) 0 2px,transparent 2px 26px)}
.fsb-a{position:absolute;left:-10%;top:0;bottom:0;width:50%;background:linear-gradient(160deg,rgba(30,91,216,.38),rgba(30,91,216,.04));clip-path:polygon(0 0,100% 0,82% 100%,0 100%)}
.fsb-glow{position:absolute;left:4%;top:25%;width:52%;height:75%;background:radial-gradient(closest-side,color-mix(in srgb,var(--ac) 38%,transparent),transparent)}

/* ── cinematic overlays (white) ── */
.ov{--navy:#0b1b4d;--blue:#1e5bd8;--orange:#f58220;--gold:#ffb81c;position:absolute;inset:0;z-index:40;display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);color:var(--navy);overflow:hidden;background:#fff;animation:ovIn .5s var(--ease-std) both}
.ov>*{position:relative;z-index:2}
.ov>.art{position:absolute;z-index:0}
.ov>.st{position:absolute;z-index:1}
.ov .rv{animation-delay:calc(var(--d,0s) + .5s)}
.ov-photo{display:flex;align-items:flex-end;justify-content:center;min-height:0}
.ov-photo img{width:100%;height:100%;object-fit:contain;object-position:center bottom;filter:drop-shadow(0 20px 34px rgba(0,0,0,.5));transform-origin:center bottom}
.ov-photo .vp-photo-bg{display:none}
.ov-photo .vp-photo-fb{font-size:clamp(7rem,18vw,16rem);opacity:.35;color:#fff}
.ov-halo{position:absolute!important;z-index:1!important;left:50%;bottom:4%;width:min(92%,72vh);aspect-ratio:1;transform:translateX(-50%);border-radius:50%;background:radial-gradient(circle,rgba(160,195,255,.55),transparent 62%);opacity:.7}
.ov-photo>img,.ov-photo>.vp-photo-fb{position:relative;z-index:2}
.ov-body{display:flex;flex-direction:column;justify-content:center;gap:clamp(10px,2vh,22px);padding:clamp(24px,4vw,76px);min-width:0}
.ov-kick{display:flex;align-items:center;gap:10px;font-size:clamp(14px,1.5vw,22px);font-weight:700;color:var(--navy)}
.dot{width:9px;height:9px;border-radius:50%;background:var(--orange);box-shadow:0 0 0 4px rgba(245,130,32,.2);animation:vpPulse 1.3s ease-in-out infinite;flex-shrink:0}
.ov-role{display:inline-block;padding:5px 18px;border-radius:6px;font-size:clamp(12px,1.2vw,17px);font-weight:700;background:var(--navy);color:#fff;transform:skewX(-10deg)}
.ov-name{font-family:var(--disp);font-style:italic;font-weight:800;line-height:.92;color:var(--navy);font-size:clamp(3.2rem,8.2vw,9.6rem);animation:rvMask 1s cubic-bezier(.22,1,.36,1) 1s both}
.ov-name.sm{font-size:clamp(2.2rem,5vw,5.6rem);animation-delay:1.3s}
.ov-line{display:block;height:5px;width:min(260px,45%);border-radius:3px;background:linear-gradient(90deg,var(--orange),var(--gold));transform-origin:left;animation:lineGrow .9s cubic-bezier(.22,1,.36,1) .95s both}
.ov-sub{font-size:clamp(14px,1.7vw,24px);color:#4d5f8a;font-weight:500}
.ov-nums{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:12px}
.ov-num{padding:clamp(10px,1.6vh,18px) 16px;border-radius:12px;background:#fff;border:1px solid #d9e2f4;border-left:5px solid var(--sc,var(--blue));box-shadow:0 8px 22px rgba(11,27,77,.09)}
.ov-num b{display:block;font-family:var(--disp);font-style:italic;font-weight:800;line-height:1;font-size:clamp(2rem,4.2vw,4.6rem);font-variant-numeric:tabular-nums}
.ov-num span{font-size:clamp(12px,1.2vw,17px);color:#5b6b91;font-weight:600}
.ov-base{display:inline-flex;align-items:baseline;gap:12px;align-self:flex-start;padding:8px 22px;border-radius:8px;background:linear-gradient(120deg,var(--orange),#ff9a3d);color:#fff;box-shadow:0 10px 24px rgba(245,130,32,.35);transform:skewX(-8deg)}
.ov-base span{font-size:clamp(13px,1.3vw,18px);font-weight:600;opacity:.95}
.ov-base b{font-family:var(--disp);font-style:italic;font-size:clamp(1.8rem,3.4vw,3.8rem);font-weight:800}
.ov-ring{position:absolute!important;z-index:5!important;top:clamp(14px,3vh,34px);right:clamp(14px,3vw,40px);display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 14px;border-radius:16px;background:#fff;border:1px solid #d9e2f4;box-shadow:0 12px 30px rgba(11,27,77,.16);font-size:clamp(11px,1.1vw,15px);font-weight:700;color:#4d5f8a}
.ov-ring-box{position:relative;width:clamp(70px,8vw,112px);height:clamp(70px,8vw,112px)}
.ov-ring svg{width:100%;height:100%;transform:rotate(-90deg)}
.ov-ring circle{fill:none;stroke-width:7}
.ov-ring .bg{stroke:#e3e9f7}
.ov-ring .fg{stroke:var(--orange);stroke-linecap:round;transition:stroke-dashoffset .2s linear}
.ov-ring-n{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:var(--disp);font-style:italic;font-weight:800;font-size:clamp(1.9rem,3.4vw,3.4rem);color:var(--navy)}
.ov-bar{position:absolute!important;left:0;right:0;bottom:0;height:6px;background:#dbe3f3;z-index:5!important}
.ov-bar i{display:block;height:100%;background:linear-gradient(90deg,var(--navy),var(--blue),var(--orange));animation:barDown 6s linear forwards}
.res-title{font-family:var(--disp);font-style:italic;font-weight:800;line-height:.88;letter-spacing:.01em;font-size:clamp(4.6rem,12vw,13rem);background:linear-gradient(180deg,var(--navy) 30%,var(--blue));-webkit-background-clip:text;background-clip:text;color:transparent;animation:rvSlam .8s cubic-bezier(.22,1,.36,1) .9s both}
.ov-res.unsold .res-title{background:linear-gradient(180deg,#7f1020 30%,#c81e3a);-webkit-background-clip:text;background-clip:text}
.res-to{font-size:clamp(14px,1.6vw,22px);color:#5b6b91;font-weight:600}
.res-team{display:flex;align-items:center;gap:clamp(14px,2vw,30px);align-self:flex-start;max-width:100%;padding:clamp(10px,1.6vh,18px) clamp(16px,2.4vw,34px) clamp(10px,1.6vh,18px) clamp(10px,1.6vh,18px);border-radius:16px;background:linear-gradient(120deg,color-mix(in srgb,var(--ac) 80%,#050b22),color-mix(in srgb,var(--ac) 42%,#050b22));color:#fff;box-shadow:0 18px 44px color-mix(in srgb,var(--ac) 40%,transparent);border-left:8px solid var(--gold)}
.res-team .vp-tlogo{width:clamp(60px,7.5vw,120px);height:clamp(60px,7.5vw,120px);border-radius:14px;font-size:1.6rem;border:2px solid rgba(255,255,255,.5)}
.res-team span{font-family:var(--disp);font-style:italic;font-weight:800;line-height:1;font-size:clamp(2.2rem,5.6vw,6.4rem);min-width:0;overflow-wrap:anywhere}
.res-lbl{font-size:clamp(12px,1.2vw,17px);color:#5b6b91;font-weight:700;margin-bottom:-6px}
.res-price{font-family:var(--disp);font-style:italic;font-weight:800;line-height:1;font-size:clamp(3.4rem,8.6vw,9.6rem);color:var(--navy);display:inline-block;padding-bottom:6px;border-bottom:6px solid var(--gold);align-self:flex-start}
.ov-res.unsold .res-price{color:#7f1020;border-bottom-color:#c81e3a;font-size:clamp(2.4rem,5vw,6rem)}
.res-sub{font-size:clamp(14px,1.6vw,24px);color:#5b6b91;font-weight:600}

/* ── top bar + hero ── */
.vp-head{display:flex;align-items:center;gap:14px;padding:calc(9px + var(--sat)) 18px 9px;background:var(--surface);border-bottom:1px solid var(--line);flex-shrink:0}
.vp-brand{flex:1;min-width:0}
.vp-kicker{font-weight:700;font-size:15px;display:flex;align-items:center;gap:8px}
.vp-tools{display:flex;align-items:center;gap:8px}
.vp-live{display:inline-flex;align-items:center;gap:7px;padding:6px 12px;border-radius:99px;font-size:12px;font-weight:600;background:var(--bad-bg);color:var(--bad);border:1px solid var(--bad-line)}
.vp-live.idle{background:var(--surface2);color:var(--muted);border-color:var(--line)}
.vp-dot{width:7px;height:7px;border-radius:50%;background:currentColor;animation:vpPulse 1.2s ease-in-out infinite}
.vp-clock{font-size:12px;color:var(--faint);font-variant-numeric:tabular-nums;min-width:62px;text-align:right}
.vp-ibtn{width:38px;height:38px;border-radius:10px;border:1px solid var(--line);background:var(--surface2);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;color:var(--muted);transition:color .15s,border-color .15s;-webkit-tap-highlight-color:transparent}
.vp-ibtn:hover{color:var(--text);border-color:var(--line2)}

.vp-hero{position:relative;flex-shrink:0;margin:12px 18px 10px;border-radius:var(--r);overflow:hidden;display:flex;align-items:center;gap:clamp(16px,3vw,40px);padding:clamp(14px,2.4vh,26px) clamp(16px,3vw,40px);min-height:clamp(170px,27vh,320px);background:linear-gradient(120deg,#0a1230,#13307a 62%,#1c2a6b);color:#fff;border:1px solid var(--line)}
.vp-hero.compact{min-height:0;padding:10px 18px;gap:16px}
.vp-hero-bg{position:absolute;inset:0;background-size:cover;background-position:center;filter:blur(36px) saturate(1.3);opacity:.4;transform:scale(1.2)}
.vp-hero::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(115deg,rgba(255,255,255,.045) 0 3px,transparent 3px 36px);pointer-events:none}
.vp-hero-banner{position:relative;z-index:1;flex:0 1 54%;align-self:stretch;display:flex;align-items:center;justify-content:center;min-width:0}
.vp-hero.compact .vp-hero-banner{flex:0 0 auto;align-self:auto}
.vp-hero-text{position:relative;z-index:1;min-width:0;flex:1}
.vp-hero-name{font-family:var(--disp);font-weight:800;line-height:.95;font-size:clamp(2.4rem,6vw,6.2rem);text-shadow:0 4px 24px rgba(0,0,0,.4)}
.vp-hero.compact .vp-hero-name{font-size:clamp(1.5rem,2.8vw,2.6rem)}
.vp-hero-meta{margin-top:10px;color:rgba(255,255,255,.78);font-size:clamp(13px,1.4vw,19px)}
.vp-hero.compact .vp-hero-meta{margin-top:4px;font-size:13px}
.vp-logo{border-radius:14px;background:rgba(255,255,255,.12);display:flex;align-items:center;justify-content:center;color:#fbbf24}

/* ── first view: sponsor slides + last result ── */
.vp-idle{--navy:#0b1b4d;--blue:#1e5bd8;--orange:#f58220;--gold:#ffb81c;position:relative;grid-column:1/-1;display:grid;grid-template-columns:1fr;overflow:hidden;border-radius:var(--r);border:1px solid #d9e2f4;min-height:0;background:#fff;color:var(--navy)}
.vp-idle.split{grid-template-columns:minmax(0,5fr) minmax(0,6fr)}
.vp-idle>*{position:relative;z-index:2}
.vp-idle>.art{position:absolute;z-index:0}
.vp-idle.split .art-l.main{width:45.5%;clip-path:polygon(0 0,100% 0,90% 100%,0 100%)}
.vp-idle.split .art-l.e2{width:47.2%;clip-path:polygon(0 0,100% 0,90% 100%,0 100%)}
.vp-idle.split .art-l.e1{width:48.8%;clip-path:polygon(0 0,100% 0,90% 100%,0 100%)}
.vp-idle .rv{animation-delay:calc(var(--d,0s) + .6s)}
.idle-pill{position:absolute!important;top:18px;right:20px;z-index:4!important;display:inline-flex;align-items:center;gap:9px;padding:7px 16px;border-radius:6px;font-size:clamp(12px,1.2vw,16px);font-weight:700;background:var(--navy);color:#fff;transform:skewX(-8deg);box-shadow:0 8px 20px rgba(11,27,77,.25)}
.idle-pill .dot{box-shadow:0 0 0 3px rgba(245,130,32,.3)}
.deck{position:relative;display:flex;align-items:center;justify-content:center;text-align:center;padding:clamp(48px,7vh,80px) clamp(16px,3vw,40px) clamp(16px,3vh,40px);min-height:0;overflow:hidden}
.deck>.st{z-index:1}
.deck-in{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:clamp(10px,2vh,24px);width:100%;max-height:100%}
.lg-name{font-family:var(--disp);font-style:italic;font-weight:800;line-height:.95;color:var(--navy);font-size:clamp(2.4rem,6vw,6.4rem)}
.lg-meta{color:#5b6b91;font-size:clamp(13px,1.4vw,20px);font-weight:500}
.lg-h{display:flex;align-items:center;gap:14px;width:100%;max-width:900px;font-size:clamp(12px,1.25vw,17px);font-weight:700;color:var(--navy)}
.lg-h::before,.lg-h::after{content:"";flex:1;height:2px;background:linear-gradient(90deg,transparent,var(--orange),transparent)}
.lg-row{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;max-width:1000px}
.mini{width:clamp(110px,12vw,170px);display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px;border-radius:12px;background:#fff;border:1px solid #d9e2f4;border-top:3px solid var(--orange);box-shadow:0 8px 20px rgba(11,27,77,.08)}
.mini .lg{width:100%;height:clamp(34px,6.5vh,64px);display:flex;align-items:center;justify-content:center}
.mini img{max-width:100%;max-height:100%;object-fit:contain}
.mini span{font-size:clamp(11px,1vw,14px);font-weight:600;color:var(--navy);text-align:center;overflow-wrap:anywhere}
.mono{display:flex;align-items:center;justify-content:center;width:100%;height:100%;border-radius:10px;background:linear-gradient(135deg,var(--navy),var(--blue));color:#fff;font-family:var(--disp);font-style:italic;font-weight:800;font-size:1.6rem}
.sp-tier{padding:6px 20px;border-radius:6px;font-size:clamp(12px,1.3vw,18px);font-weight:700;color:#fff;background:linear-gradient(120deg,var(--navy),var(--blue));transform:skewX(-10deg)}
.sp-card{background:#fff;border-radius:18px;border:1px solid #d9e2f4;border-top:7px solid var(--orange);box-shadow:0 26px 64px rgba(11,27,77,.18);padding:clamp(18px,4vh,48px) clamp(24px,4vw,64px);max-width:92%;min-width:clamp(220px,32vw,520px);display:flex;align-items:center;justify-content:center}
.sp-card img{display:block;max-height:clamp(70px,24vh,260px);max-width:100%;object-fit:contain}
.sp-card .mono{width:clamp(110px,16vh,200px);height:clamp(110px,16vh,200px);border-radius:18px;font-size:clamp(3rem,7vh,6rem)}
.sp-nm{font-family:var(--disp);font-style:italic;font-weight:800;line-height:1;color:var(--navy);font-size:clamp(2.2rem,5vw,5.4rem);overflow-wrap:anywhere}
.deck-dots{display:flex;gap:7px;align-items:center;font-size:12px;font-weight:700;color:#5b6b91}
.deck-dots i{width:7px;height:7px;border-radius:50%;background:#c9d3ea}
.deck-dots i.on{width:22px;border-radius:4px;background:linear-gradient(90deg,var(--orange),var(--gold))}
.idle-wait{display:flex;flex-direction:column;align-items:center;gap:12px}
.idle-wait-t{font-family:var(--disp);font-style:italic;font-weight:800;font-size:clamp(2rem,4vw,4rem);color:var(--navy)}
.vp-wait-ic{width:68px;height:68px;border-radius:50%;background:#fff;border:1px solid #d9e2f4;display:flex;align-items:center;justify-content:center;color:var(--blue);box-shadow:0 8px 20px rgba(11,27,77,.1)}
/* last result (left) */
.rs-panel{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:clamp(8px,1.6vh,16px);padding:clamp(48px,7vh,76px) clamp(40px,8vw,120px) clamp(16px,3vh,36px) clamp(18px,3vw,44px);color:#fff;min-height:0;overflow:hidden}
.rs-kick{font-size:clamp(12px,1.2vw,16px);font-weight:700;color:rgba(255,255,255,.85);display:flex;align-items:center;gap:8px}
.rs-photo{flex:1;min-height:0;width:100%;display:flex;align-items:flex-end;justify-content:center}
.rs-photo img{max-width:100%;max-height:100%;object-fit:contain;filter:drop-shadow(0 14px 26px rgba(0,0,0,.55))}
.rs-photo .mono{width:clamp(90px,16vh,170px);height:clamp(90px,16vh,170px);font-size:3rem;background:rgba(255,255,255,.14)}
.rs-name{font-family:var(--disp);font-style:italic;font-weight:800;line-height:.95;font-size:clamp(2rem,4.4vw,4.8rem);overflow-wrap:anywhere}
.rs-badge{padding:4px 18px;border-radius:6px;font-weight:800;font-size:clamp(13px,1.4vw,20px);letter-spacing:.06em;transform:skewX(-10deg)}
.rs-badge.sold{background:var(--gold);color:#1a1200}.rs-badge.unsold{background:#ef4444;color:#fff}
.rs-team{display:flex;align-items:center;gap:12px;min-width:0}
.rs-team .vp-tlogo{width:clamp(40px,5vw,72px);height:clamp(40px,5vw,72px);border-radius:12px;border:2px solid rgba(255,255,255,.5)}
.rs-team b{font-family:var(--disp);font-style:italic;font-weight:800;line-height:1;font-size:clamp(1.4rem,2.8vw,3rem);overflow-wrap:anywhere}
.rs-price{font-family:var(--disp);font-style:italic;font-weight:800;line-height:1;color:var(--gold);font-size:clamp(2.4rem,5.2vw,5.6rem)}
.rs-sub{color:rgba(255,255,255,.78);font-size:clamp(13px,1.3vw,18px)}

/* ── stats strip ── */
.vp-strip{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;padding:0 18px 10px;flex-shrink:0}
.vp-stat{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-sm);padding:9px 14px;display:flex;align-items:baseline;justify-content:space-between;gap:8px}
.vp-stat b{font-family:var(--disp);font-size:1.7rem;font-weight:700;line-height:1;font-variant-numeric:tabular-nums}
.vp-stat span{font-size:12px;color:var(--muted)}

/* ── main stage ── */
.vp-main{position:relative;z-index:1;flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:12px;padding:0 18px 12px}
.vp-stage{min-height:0;display:grid;grid-template-columns:minmax(0,4fr) minmax(0,7fr);gap:12px}
.vp-photo{position:relative;display:flex;align-items:flex-end;justify-content:center;overflow:hidden;min-height:0;border-radius:var(--r);border:1px solid var(--line);background:radial-gradient(75% 60% at 50% 100%,color-mix(in srgb,var(--rc) 38%,transparent),transparent 72%),var(--surface)}
.vp-photo-bg{position:absolute;inset:0;background-size:cover;background-position:center;filter:blur(30px) saturate(.5);opacity:.25;transform:scale(1.15)}
.vp-photo img{position:relative;z-index:1;width:100%;height:100%;object-fit:contain;object-position:center bottom;filter:drop-shadow(0 14px 26px rgba(0,0,0,.35))}
.vp-photo-fb{position:relative;z-index:1;align-self:center;font-family:var(--disp);font-size:clamp(5rem,14vw,11rem);font-weight:800;opacity:.2}
.vp-badge{position:absolute;z-index:2;top:14px;left:14px;display:inline-flex;align-items:center;gap:7px;padding:6px 13px;border-radius:99px;font-size:12px;font-weight:700;backdrop-filter:blur(8px);animation:vpPop .3s ease}
.vp-badge.live{background:var(--bad-bg);color:var(--bad);border:1px solid var(--bad-line)}
.vp-badge.sold{background:var(--ok-bg);color:var(--ok);border:1px solid var(--ok-line)}
.vp-badge.unsold{background:var(--bad-bg);color:var(--bad);border:1px solid var(--bad-line)}
.vp-info{display:flex;flex-direction:column;gap:14px;padding:22px 24px;overflow-y:auto;min-height:0;border-radius:var(--r);border:1px solid var(--line);background:var(--surface)}
.vp-info::-webkit-scrollbar{width:4px}.vp-info::-webkit-scrollbar-thumb{background:var(--line2);border-radius:2px}
.vp-role{display:inline-block;align-self:flex-start;padding:4px 13px;border-radius:99px;font-size:12px;font-weight:600}
.vp-name{font-family:var(--disp);font-size:clamp(2.6rem,5.2vw,5.6rem);font-weight:800;line-height:.95;margin-top:8px;overflow-wrap:anywhere}
.vp-sub{color:var(--muted);margin-top:8px;font-size:clamp(12px,1.2vw,15px)}
.vp-sec{font-size:12px;font-weight:600;color:var(--muted);margin-bottom:8px}
.vp-bid{border-radius:var(--r);padding:18px 22px;border:1px solid var(--line);background:var(--surface2);display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
.vp-bid.sold{background:var(--ok-bg);border-color:var(--ok-line)}
.vp-bid.unsold{background:var(--bad-bg);border-color:var(--bad-line)}
.vp-bid-label{font-size:clamp(13px,1.2vw,17px);color:var(--muted);margin-bottom:4px}
.vp-bid-amt{font-family:var(--disp);font-size:clamp(3.2rem,6.4vw,7rem);font-weight:800;line-height:1;color:var(--bid);font-variant-numeric:tabular-nums}
.vp-bid.sold .vp-bid-amt{color:var(--ok)}.vp-bid.unsold .vp-bid-amt{color:var(--bad)}
.vp-bidder{display:flex;align-items:center;gap:14px;min-width:0}
.vp-tlogo{width:clamp(46px,4.6vw,76px);height:clamp(46px,4.6vw,76px);border-radius:14px;overflow:hidden;display:flex;align-items:center;justify-content:center;font-family:var(--disp);font-weight:700;color:#fff;font-size:1.1rem;flex-shrink:0}
.vp-tlogo img{width:100%;height:100%;object-fit:cover}
.vp-bidder b{display:block;font-family:var(--disp);font-size:clamp(1.6rem,3vw,3.2rem);font-weight:800;line-height:1.05;overflow-wrap:anywhere}
.vp-bidder small{display:block;color:var(--muted);font-size:clamp(12px,1.1vw,16px)}
.vp-hist{display:flex;flex-direction:column;gap:6px}
.vp-hist-row{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:10px 18px;border-radius:var(--r-sm);background:var(--surface2);border:1px solid var(--line);font-family:var(--disp);font-weight:700;font-size:clamp(1.3rem,2.4vw,2.5rem);line-height:1.1;color:var(--muted)}
.vp-hist-row span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vp-hist-row span:last-child{font-variant-numeric:tabular-nums}
.vp-hist-row.top{background:var(--ok-bg);border-color:var(--ok-line);color:var(--ok)}
.vp-numbers{display:grid;grid-template-columns:repeat(auto-fit,minmax(92px,1fr));gap:8px}
.vp-num{background:var(--surface2);border:1px solid var(--line);border-radius:var(--r-sm);padding:10px 12px}
.vp-num b{display:block;font-family:var(--disp);font-size:1.8rem;font-weight:700;line-height:1;font-variant-numeric:tabular-nums}
.vp-num span{font-size:11px;color:var(--muted)}
.vp-announce{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;border-radius:var(--r-sm);background:var(--warn-bg);border:1px solid var(--warn);color:var(--warn);font-weight:700}
.vp-announce small{display:block;font-weight:500;color:var(--muted)}
.vp-announce .n{font-family:var(--disp);font-size:2rem;line-height:1}
.vp-announce i{position:absolute;left:0;bottom:0;height:3px;background:var(--warn);transition:width .2s linear}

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
.vp-pop{position:relative;z-index:2;width:100%;max-width:460px;margin:auto;background:var(--surface);border:1px solid var(--line2);border-radius:22px;overflow:hidden;box-shadow:var(--shadow);animation:vpPop .4s var(--ease-dramatic)}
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

/* ── mobile sheets, chat ── */
.vp-backdrop{position:fixed;inset:0;z-index:5000;background:var(--scrim);animation:vpFade .2s}
.vp-sheet{position:fixed;left:0;right:0;bottom:0;z-index:5001;max-height:74vh;display:flex;flex-direction:column;background:var(--surface);border-radius:20px 20px 0 0;border-top:1px solid var(--line2);animation:vpSheet .3s cubic-bezier(.22,1,.36,1);padding-bottom:var(--sab)}
.vp-handle{width:40px;height:4px;border-radius:2px;background:var(--line2);margin:10px auto 6px;flex-shrink:0}
.vp-fab{position:fixed;right:18px;bottom:calc(18px + var(--sab));z-index:4000;width:52px;height:52px;border-radius:50%;border:0;background:var(--bid);color:#1a1200;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:var(--shadow);-webkit-tap-highlight-color:transparent}
.vp-fab b{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;padding:0 4px;border-radius:9px;background:var(--bad);color:#fff;font-size:10px;display:flex;align-items:center;justify-content:center;border:2px solid var(--bg)}
.vp-teams-btn{display:none;position:fixed;right:18px;bottom:calc(80px + var(--sab));z-index:3999;align-items:center;gap:7px;padding:9px 16px;border-radius:99px;background:var(--surface);border:1px solid var(--line2);font-size:13px;font-weight:600;cursor:pointer;box-shadow:var(--shadow)}
.vp-chat{position:fixed;left:0;right:0;bottom:0;z-index:6000;height:72vh;display:flex;flex-direction:column;background:var(--surface);border-radius:20px 20px 0 0;border-top:1px solid var(--line2);box-shadow:var(--shadow);animation:vpSheet .28s cubic-bezier(.22,1,.36,1);padding-bottom:calc(8px + var(--sab))}
.vp-chat.closed{display:none}
.vp-chat-in{flex:1;display:flex;flex-direction:column;overflow:hidden}
.vp-foot{text-align:center;padding:6px 8px calc(6px + var(--sab));font-size:11px;color:var(--faint);border-top:1px solid var(--line);background:var(--surface);flex-shrink:0}

/* ── fullscreen: always the dark broadcast look ── */
.vp.fs[data-theme=dark]{--bg:#070b18;--surface:#111a2e;--surface2:#18233b;--line:rgba(255,255,255,.12);--line2:rgba(255,255,255,.2);--text:#eaf0fb;--muted:#b3c0da;--faint:#7d8ba8;--ok:#34d399;--ok-bg:rgba(52,211,153,.14);--ok-line:rgba(52,211,153,.4);--bad:#f87171;--bad-bg:rgba(248,113,113,.14);--bad-line:rgba(248,113,113,.38);--warn:#fbbf24;--warn-bg:rgba(251,191,36,.14);--bid:#fbbf24;color-scheme:dark}
.fs-top{position:relative;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:calc(14px + var(--sat)) 24px 12px;flex-shrink:0}
.fs-brand{display:flex;align-items:center;gap:16px;min-width:0}
.fs-name{font-family:var(--disp);font-style:italic;font-weight:800;line-height:1;font-size:clamp(1.6rem,3vw,3rem);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fs-sub{font-size:clamp(12px,1.1vw,15px);color:var(--muted);margin-top:3px}
.vp.fs .vp-main{grid-template-columns:1fr;padding:6px 24px 16px}
.vp.fs .vp-stage{grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:16px}
.vp.fs .vp-photo,.vp.fs .vp-info{background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.14);backdrop-filter:blur(10px)}
.vp.fs .vp-photo{background:radial-gradient(75% 60% at 50% 100%,color-mix(in srgb,var(--rc) 42%,transparent),transparent 72%),rgba(255,255,255,.04)}
.vp.fs .vp-info{padding:clamp(20px,2.6vw,44px);gap:clamp(12px,2vh,22px)}
.vp.fs .vp-name{font-size:clamp(3rem,6.6vw,8rem)}
.vp.fs .vp-sub{font-size:clamp(14px,1.5vw,22px)}
.vp.fs .vp-bid{padding:clamp(14px,2.4vh,28px) clamp(18px,2.4vw,36px)}
.vp.fs .vp-bid-amt{font-size:clamp(3.6rem,8vw,9.6rem)}
.vp.fs .vp-bidder b{font-size:clamp(2rem,4.2vw,5rem)}
.vp.fs .vp-hist-row{font-size:clamp(1.5rem,2.9vw,3.4rem);padding:clamp(8px,1.4vh,14px) 22px}
.vp.fs .vp-num b{font-size:clamp(2rem,3.4vw,4rem)}
.vp.fs .vp-num span{font-size:clamp(11px,1.1vw,15px)}

.vp-name,.vp-hero-name,.vp-bid-amt,.vp-bidder b,.vp-hist-row,.vp-stat b,.vp-team-purse{font-style:italic}
.vp-hero{background:linear-gradient(120deg,#07102f,#0f2c7a 62%,#1b3fa8)}
.vp-tab.on{box-shadow:inset 0 -2px 0 var(--orange)}

.bn{display:block;flex:none;max-width:100%;aspect-ratio:var(--ar,2);width:min(var(--mw,100%),calc(var(--mh,120px) * var(--ar,2)))}
.bn img{display:block;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 10px 24px rgba(0,0,0,.35))}

/* ── Marathi-safe headings: room above and below tall Devanagari glyphs ── */
.vp-name,.ov-name,.rs-name,.lg-name,.sp-nm,.vp-hero-name,.fs-name,.vp-pop h3,.vp-bidder b,.rs-team b,.res-team span,.vp-team-name{line-height:1.14;padding-block:.05em}
.vp-hist-row span:first-child{padding-block:.1em}
.dv{font-style:normal!important;line-height:1.4!important;font-weight:700}

/* ── continuous loops ── */
@keyframes hatchA{to{transform:translateX(26.5px)}}
@keyframes hatchB{to{transform:translateX(28.7px)}}
@keyframes hatchC{to{transform:translateX(39.7px)}}
@keyframes glowPulse{50%{opacity:.55}}
@keyframes fsbDrift{to{transform:translateX(4%)}}
.art-hatch{left:-60px;right:-60px;top:0;bottom:0;animation:hatchA 14s linear infinite}
.fsb-hatch{left:-60px;right:-60px;animation:hatchB 14s linear infinite}
.vp-hero::after{inset:0 -60px;animation:hatchC 16s linear infinite}
.fsb-a{animation:fsbDrift 18s var(--ease-std) infinite alternate}
.sp-card{position:relative;overflow:hidden}

/* ── text accents that keep flowing, ribbons, blobs ── */
@keyframes lineFlow{to{background-position:200% 0}}
@keyframes priceFlow{to{background-position:200% 100%}}
@keyframes hatchD{to{transform:translateX(24.3px)}}
@keyframes blobOrbit{0%{transform:translate(0,0) scale(1)}50%{transform:translate(24%,16%) scale(1.2)}100%{transform:translate(6%,-18%) scale(.95)}}
@keyframes edgeSway{from{transform:translateX(0)}to{transform:translateX(16px)}}
@keyframes rvSk8{from{opacity:0;transform:translateY(26px) skewX(-8deg)}to{opacity:1;transform:skewX(-8deg)}}
@keyframes rvSk10{from{opacity:0;transform:translateY(26px) skewX(-10deg)}to{opacity:1;transform:skewX(-10deg)}}
.art-l.e1{animation:artLeft 1s cubic-bezier(.22,1,.36,1) .58s both,edgeSway 3.6s ease-in-out 1.7s infinite alternate}
.art-l.e2{animation:artLeft 1s cubic-bezier(.22,1,.36,1) .52s both,edgeSway 3s ease-in-out 1.6s infinite alternate-reverse}
.art-l.main::after{inset:0 -60px;background:repeating-linear-gradient(115deg,rgba(255,255,255,.08) 0 2px,transparent 2px 22px);animation:hatchD 12s linear infinite}
.art-blob{display:block;position:absolute;left:8%;top:18%;width:58%;height:64%;border-radius:50%;background:radial-gradient(closest-side,rgba(110,165,255,.55),transparent);animation:blobOrbit 14s ease-in-out infinite alternate}
.ov-line{background:linear-gradient(90deg,var(--orange),var(--gold),var(--orange));background-size:200% 100%;animation:lineGrow .9s cubic-bezier(.22,1,.36,1) .95s both,lineFlow 2.4s linear infinite}
.ov-base{animation:rvSk8 .8s cubic-bezier(.22,1,.36,1) both;animation-delay:calc(var(--d,0s) + .5s)}
.rs-badge,.sp-tier{animation:rvSk10 .8s cubic-bezier(.22,1,.36,1) both;animation-delay:calc(var(--d,0s) + .6s)}
.res-price{border-bottom:0;padding-bottom:12px;background:linear-gradient(90deg,var(--gold),#fff1b8,var(--gold)) 0 100%/200% 6px repeat-x;animation:rvUp .8s cubic-bezier(.22,1,.36,1) both,priceFlow 2.2s linear infinite;animation-delay:calc(var(--d,0s) + .5s),0s}
.ov-res.unsold .res-price{background-image:linear-gradient(90deg,#c81e3a,#ff9aa8,#c81e3a)}
.lg-h::before,.lg-h::after{background:linear-gradient(90deg,transparent,var(--orange),var(--gold),var(--orange),transparent);background-size:200% 100%;animation:lineFlow 3s linear infinite}
.sp-card{border-top:1px solid #d9e2f4}
.mini{position:relative;overflow:hidden;border-top:1px solid #d9e2f4}

/* fullscreen in light mode */
.vp.fs[data-theme=light] .fsb{background:linear-gradient(135deg,#f6f9fe,#e8eef9 60%,#dde7f6)}
.vp.fs[data-theme=light] .fsb-hatch{background:repeating-linear-gradient(115deg,rgba(11,27,77,.05) 0 2px,transparent 2px 26px)}
.vp.fs[data-theme=light] .fsb-a{background:linear-gradient(160deg,rgba(30,91,216,.16),rgba(30,91,216,.02))}
.vp.fs[data-theme=light] .vp-photo,.vp.fs[data-theme=light] .vp-info{background:rgba(255,255,255,.82);border-color:var(--line);backdrop-filter:blur(10px)}
.vp.fs[data-theme=light] .vp-photo{background:radial-gradient(75% 60% at 50% 100%,color-mix(in srgb,var(--rc) 30%,transparent),transparent 72%),rgba(255,255,255,.82)}

/* paused auction */
.ps-icon{display:flex;gap:10px;height:clamp(40px,7vh,72px)}
.ps-icon i{display:block;width:clamp(14px,2.4vh,26px);height:100%;border-radius:5px;background:var(--gold)}
.ps-title{font-family:var(--disp);font-style:italic;font-weight:800;line-height:1.1;font-size:clamp(2.6rem,6.4vw,7rem);padding-block:.04em}
.ps-line{display:block;height:5px;width:min(220px,50%);border-radius:3px;background:linear-gradient(90deg,var(--orange),var(--gold))}
.ps-player{margin-top:6px;padding:12px 16px;border-radius:12px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.2);max-width:100%}
.ps-player small{display:block;color:rgba(255,255,255,.75);font-size:clamp(11px,1.1vw,15px);margin-bottom:2px}
.ps-player b{display:block;font-family:var(--disp);font-style:italic;font-weight:800;font-size:clamp(1.5rem,2.8vw,3rem);line-height:1.25;overflow-wrap:anywhere}
.ps-player span{color:var(--gold);font-weight:700;font-size:clamp(13px,1.4vw,19px)}

/* ═════════ MOTION SYSTEM v9 ═════════
   150-250ms feedback, 250-450ms transitions, 600-1000ms intros,
   700-1200ms SOLD/UNSOLD, 8-22s ambient. Easing tokens live on .vp. */
@keyframes soldImpact{
  0%{opacity:0;transform:scale(2.4);filter:blur(14px)}
  55%{opacity:1;transform:scale(.94);filter:blur(0)}
  75%{transform:scale(1.03)}
  100%{opacity:1;transform:none;filter:none}}
@keyframes unsoldDrop{0%{opacity:0;transform:translateY(-9%) scale(1.22);filter:blur(8px)}100%{opacity:1;transform:none;filter:none}}
@keyframes impactShake{0%,100%{transform:none}25%{transform:translate(-4px,2px)}50%{transform:translate(3px,-2px)}75%{transform:translate(-2px,1px)}}
@keyframes burstOut{from{opacity:0;transform:translate(-50%,-50%) scale(.2)}to{opacity:.85;transform:translate(-50%,-50%) scale(1)}}
@keyframes redPulse{from{opacity:.1}to{opacity:.9}}
@keyframes teamWipe{from{opacity:0;clip-path:inset(0 100% 0 0)}to{opacity:1;clip-path:inset(0 -2% 0 0)}}
@keyframes ovWipeX{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes ovWipeY{from{clip-path:inset(0 0 100% 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes haloIn{from{opacity:0;transform:translateX(-50%) scale(.6)}to{opacity:.7;transform:translateX(-50%) scale(1)}}
@keyframes haloBreath{from{opacity:.7;transform:translateX(-50%) scale(1)}to{opacity:.5;transform:translateX(-50%) scale(1.08)}}
@keyframes fsbGlow{from{transform:translate(0,0) scale(1);opacity:.9}to{transform:translate(6%,-5%) scale(1.15);opacity:.6}}
@keyframes deckOut{to{opacity:0;transform:translateX(-5%) scale(.98)}}
@keyframes deckIn{from{opacity:0;transform:translateX(5%) scale(.98)}to{opacity:1;transform:none}}
@keyframes photoIn{from{opacity:0;clip-path:inset(100% 0 0 0);transform:scale(.97)}to{opacity:1;clip-path:inset(0 0 0 0);transform:none}}
@keyframes infoIn{from{opacity:0;transform:translateX(3%)}to{opacity:1;transform:none}}
@keyframes histIn{from{opacity:0;transform:translateX(-14px) scale(.98)}to{opacity:1;transform:none}}
@keyframes leadIn{from{opacity:0;transform:translateX(-18px)}to{opacity:1;transform:none}}
@keyframes leadFlash{0%{opacity:0}25%{opacity:.85}100%{opacity:0}}
@keyframes hotPulse{from{opacity:.12}to{opacity:.5}}

/* overlay entrances */
.ov-res.sold{animation:ovWipeX .55s var(--ease-dramatic) both}
.ov-res.unsold{animation:ovWipeY .65s var(--ease-dramatic) both}

/* intro: photo rises and fades in, slow camera push, halo, one light sweep, name reveal */
.ov-photo{overflow:hidden}
.ov-photo img{animation:phRise 1s var(--ease-dramatic) .8s both,phKen 14s var(--ease-std) 1.8s infinite alternate;will-change:transform}
.ov-halo{animation:haloIn 1.2s var(--ease-out) .6s both,haloBreath 9s var(--ease-std) 1.8s infinite alternate}
.ov-intro .ov-photo::after{content:"";position:absolute;inset:0;z-index:3;pointer-events:none;background:linear-gradient(105deg,transparent 42%,rgba(255,255,255,.55) 50%,transparent 58%);mix-blend-mode:soft-light;animation:spGlint 2.4s var(--ease-std) 1.6s 1 both}
.ov-name{animation:rvMask .9s var(--ease-dramatic) .95s both}
.ov-name.sm{animation-delay:1.25s}

/* SOLD: team-colour stinger, impact slam + shake, gold burst with rays, team card wipe, light sweep */
.ov-res.sold .st i:nth-child(1){background:color-mix(in srgb,var(--ac) 40%,#06102e)}
.ov-res.sold .st i:nth-child(2){background:var(--ac)}
.res-hero{position:relative;align-self:flex-start}
.ov-res.sold .res-title{animation:soldImpact .9s var(--ease-dramatic) .9s both}
.ov-res.sold .ov-body{animation:impactShake .4s linear 1.4s 1}
.res-burst{display:block;position:absolute;z-index:-1;left:50%;top:50%;width:min(110vh,64vw);aspect-ratio:1;border-radius:50%;pointer-events:none;background:radial-gradient(closest-side,color-mix(in srgb,var(--gold) 70%,transparent),transparent 70%);animation:burstOut 1.1s var(--ease-dramatic) 1.1s both}
.res-burst::after{content:"";position:absolute;inset:0;border-radius:50%;background:repeating-conic-gradient(rgba(255,184,28,.35) 0 6deg,transparent 6deg 18deg);-webkit-mask:radial-gradient(closest-side,#000,transparent 85%);mask:radial-gradient(closest-side,#000,transparent 85%);animation:scSpin 40s linear infinite}
.ov-res.sold .res-team{animation:teamWipe .8s var(--ease-dramatic) calc(var(--d,0s) + .5s) both}
.ov-res.sold::after{content:"";position:absolute;inset:0;z-index:3;pointer-events:none;background:linear-gradient(105deg,transparent 42%,rgba(255,255,255,.6) 50%,transparent 58%);animation:spGlint 2s var(--ease-std) 1s 1 both}

/* UNSOLD: red stinger from the right, slow drop-in, red vignette pulse and sweep (no burst, no confetti) */
.ov-res.unsold .st{transform:scaleX(-1)}
.ov-res.unsold .st i:nth-child(1){background:#2a0a10}
.ov-res.unsold .st i:nth-child(2){background:#7f1020}
.ov-res.unsold .st i:nth-child(3){background:#c81e3a}
.ov-res.unsold .st i:nth-child(4){background:#ff9aa8}
.ov-res.unsold .res-title{animation:unsoldDrop 1s var(--ease-dramatic) .9s both}
.ov-res.unsold::before{content:"";position:absolute;inset:0;z-index:1;pointer-events:none;opacity:0;background:radial-gradient(120% 90% at 30% 50%,transparent 40%,rgba(200,30,58,.3));animation:redPulse 3.2s var(--ease-std) 1.4s infinite alternate}
.ov-res.unsold::after{content:"";position:absolute;inset:0;z-index:3;pointer-events:none;background:linear-gradient(105deg,transparent 42%,rgba(255,90,110,.35) 50%,transparent 58%);animation:spGlint 3s var(--ease-std) 1.2s 1 both}

/* exit (applied while React keeps the overlay mounted) */
.ov.out{animation:ovOut .55s var(--ease-std) forwards;pointer-events:none}

/* sponsor and league slides: exit before the next one enters */
.deck-in{animation:deckIn .7s var(--ease-out) both}
.deck-in.out{animation:deckOut .45s var(--ease-std) forwards}

/* live bidding */
.vp-photo{animation:photoIn .8s var(--ease-out) both}
.vp-info{animation:infoIn .6s var(--ease-out) .1s both}
.vp-bid{position:relative}
.vp-bid-amt{display:block;transform-origin:left center;will-change:transform}
.vp-bid.hot::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;box-shadow:0 0 44px color-mix(in srgb,var(--tc) 55%,transparent),inset 0 0 0 1px color-mix(in srgb,var(--tc) 60%,transparent);animation:hotPulse 2.6s var(--ease-std) infinite alternate}
.vp-bid-flash{position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:linear-gradient(100deg,color-mix(in srgb,var(--tc) 38%,transparent),transparent 70%);opacity:0;animation:leadFlash .9s var(--ease-std) both}
.vp-bidder{animation:leadIn .5s var(--ease-out) both}
.vp-hist-row.top{animation:histIn .4s var(--ease-out) both}

/* modal result exit */
.vp-modal.out{animation:vpFadeOut .25s var(--ease-std) forwards;pointer-events:none}
.vp-modal.out .vp-pop{animation:popOut .25s var(--ease-std) forwards}

/* ambient depth */
.fsb-glow{animation:fsbGlow 18s var(--ease-std) infinite alternate;will-change:transform}
.fsb-glow2{position:absolute;right:-6%;bottom:-10%;width:46%;height:70%;background:radial-gradient(closest-side,rgba(245,130,32,.16),transparent);animation:fsbGlow 22s var(--ease-std) -6s infinite alternate-reverse;will-change:transform}
.fsb::after{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 42%,rgba(255,255,255,.05) 50%,transparent 58%);animation:spGlint 16s var(--ease-std) 4s infinite}

/* ── tablet ── */
@media (max-width:1100px){
  .vp-main{grid-template-columns:minmax(0,1fr) 300px}
  .vp-stage{grid-template-columns:1fr;grid-template-rows:minmax(170px,36%) 1fr}
}

/* ── phones and small tablets: page scrolls normally ── */
@media (max-width:860px){
  .vp{height:auto;min-height:100vh;min-height:100dvh;overflow:visible}
  .vp-head{padding:calc(8px + var(--sat)) 12px 8px;position:sticky;top:0;z-index:20}
  .vp-clock,.vp-hide-m{display:none}
  .vp-hero{flex-direction:column;text-align:center;margin:10px 12px 8px;min-height:0;gap:10px;padding:14px}
  .vp-hero-banner{flex:none;width:100%}
  .vp-hero-name{font-size:clamp(1.9rem,9vw,3rem)}
  .vp-hero.compact{flex-direction:row;text-align:left;padding:8px 12px;gap:12px}
  .vp-hero.compact .vp-hero-banner{width:auto}
  .vp-hero.compact .vp-hero-name{font-size:1.3rem}
  .vp-hero.compact .vp-hero-meta{display:none}
  .vp-strip{padding:0 12px 8px;gap:6px}
  .vp-stat{flex-direction:column;align-items:flex-start;gap:2px;padding:8px 10px}
  .vp-stat b{font-size:1.4rem}
  .vp-main{display:block;flex:none;padding:0 12px 104px}
  .vp-stage{display:flex;flex-direction:column;gap:10px}
  .vp-photo{flex:none;height:38vh;min-height:230px;max-height:380px}
  .vp-info{overflow:visible;padding:16px;gap:12px}
  .vp-name{font-size:clamp(2.2rem,11vw,3.4rem)}
  .vp-bid{padding:14px 16px}
  .vp-bid-amt{font-size:clamp(3rem,16vw,4.6rem)}
  .vp-bidder b{font-size:1.7rem}
  .vp-hist-row{font-size:1.35rem;padding:9px 14px}
  .vp-side{display:none}
  .vp-idle{min-height:62vh}
  .vp-idle.split{grid-template-columns:1fr}
  .vp-idle .art-l{display:none}
  .rs-panel{padding:48px 18px 18px;background:linear-gradient(160deg,var(--p1,#0b1b4d),var(--p2,#17307f));max-height:46vh}
  .rs-photo{max-height:26vh}
  .deck{padding:20px 14px 24px}
  .idle-pill{top:10px;right:10px}
  .ov .art-l{width:100%!important;bottom:auto;clip-path:polygon(0 0,100% 0,100% 88%,0 100%)}
  .ov .art-l.e1{height:44%}.ov .art-l.e2{height:42%}.ov .art-l.main{height:40%}
  .vp-teams-btn{display:inline-flex}
  .vp-modal{display:block;padding:10px}
  .vp-pop{position:sticky;top:calc(70px + var(--sat));margin:0 auto}
  .vp-foot{padding-bottom:calc(90px + var(--sab))}
  .ov{grid-template-columns:1fr;grid-template-rows:minmax(0,38%) minmax(0,62%)}
  .ov-body{padding:16px 20px;justify-content:flex-start;overflow:hidden}
  .ov-ring{padding:6px 10px}
  .ov-nums{grid-template-columns:repeat(3,1fr);gap:8px}
  /* fullscreen on a phone keeps a fixed one-screen layout */
  .vp.fs{height:100dvh;overflow:hidden}
  .vp.fs .vp-main{display:grid;flex:1;padding:0 12px 10px}
  .vp.fs .vp-stage{display:grid;grid-template-columns:1fr;grid-template-rows:34% 1fr}
  .vp.fs .vp-photo{height:auto;min-height:0;max-height:none}
  .vp.fs .vp-info{overflow-y:auto}
  .fs-top{padding:calc(10px + var(--sat)) 14px 8px}
  /* lighter motion on phones and weaker devices: keep entrances, drop decorative loops */
  .art-hatch,.fsb-hatch,.vp-hero::after,.art-l.main::after,.art-blob,.fsb-glow2,.fsb::after,.ov-halo,.res-burst::after,.ov-res.unsold::before{animation:none}
  .ov-res.sold .ov-body{animation:none}
}
@media (max-width:520px){.vp-hero-meta{font-size:12px}}
`;

function useInjectedStyles() {
  useEffect(() => {
    const old = document.getElementById('vp-v9-styles');
    if (old) old.remove();
    const s = document.createElement('style');
    s.id = 'vp-v9-styles';
    s.textContent = CSS;
    document.head.appendChild(s);
    ['vp-v8-styles', 'vp-v7-styles', 'vp-v6-styles', 'vp-v5-styles'].forEach(id => document.getElementById(id)?.remove());
  }, []);
}

/* ───────────────────────── building blocks ───────────────────────── */

/* dark broadcast backdrop for the fullscreen live view */
function FsBackdrop({ accent = '#1e5bd8' }) {
  return (
    <div className="fsb" style={{ '--ac': accent }} aria-hidden="true">
      <i className="fsb-hatch" /><i className="fsb-a" /><i className="fsb-glow" /><i className="fsb-glow2" />
    </div>
  );
}

/* colour stinger: navy, blue, orange and gold bars sweep across, then the content appears */
const Stinger = () => <div className="st" aria-hidden="true"><i /><i /><i /><i /></div>;

/* white stage with an angled navy block on the left */
const OverlayArt = () => (
  <div className="art" aria-hidden="true">
    <i className="art-hatch" />
    <i className="art-l e1" /><i className="art-l e2" /><i className="art-l main"><b className="art-blob" /></i>
  </div>
);

/* shows the whole banner at its own proportions (never cropped) */
function Banner({ src, alt = '', mh = '120px', mw = '100%' }) {
  const [ar, setAr] = useState(2);
  return (
    <span className="bn" style={{ '--ar': ar, '--mh': mh, '--mw': mw }}>
      <img src={src} alt={alt} onLoad={e => { const { naturalWidth: w, naturalHeight: h } = e.target; if (w && h) setAr(w / h); }} />
    </span>
  );
}

function PlayerPhoto({ player, color }) {
  return (
    <>
      {player.imageUrl && <div className="vp-photo-bg" style={{ backgroundImage: `url(${player.imageUrl})` }} />}
      {player.imageUrl
        ? <img src={player.imageUrl} alt={player.name} />
        : <div className="vp-photo-fb" style={{ color }}>{initials(player.name)}</div>}
    </>
  );
}

/* counts down `total` seconds from mount, then calls onDone once */
function useCountdown(total, onDone) {
  const [left, setLeft] = useState(total);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => {
      const l = Math.max(0, total - (Date.now() - start) / 1000);
      setLeft(l);
      if (l <= 0) { clearInterval(id); doneRef.current?.(); }
    }, 200);
    return () => clearInterval(id);
  }, [total]);
  return left;
}

function CountUp({ value, delay = 900, duration = 1800 }) {
  const n = Number(value);
  const [v, setV] = useState(0);
  useEffect(() => {
    if (reducedMotion()) { setV(n); return; }
    let raf;
    const t0 = performance.now();
    const tick = t => {
      const k = Math.max(0, Math.min(1, (t - t0 - delay) / duration));
      setV(n * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [n, delay, duration]);
  const dec = Number.isInteger(n) ? 0 : (String(n).split('.')[1] || '').length;
  return <>{v.toFixed(dec)}</>;
}

/* money that counts up to its real value and always lands exactly on it */
function CountMoney({ value, delay = 900, duration = 1400 }) {
  const n = Number(value);
  const [v, setV] = useState(0);
  useEffect(() => {
    if (reducedMotion()) { setV(n); return; }
    let raf;
    const t0 = performance.now();
    const tick = t => {
      const k = Math.max(0, Math.min(1, (t - t0 - delay) / duration));
      setV(k < 1 ? n * (1 - Math.pow(1 - k, 4)) : n);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [n, delay, duration]);
  return <>{formatCurrency(v === n ? n : Math.round(v))}</>;
}

/* live bid amount: tweens between values, scales up and settles on increases.
   Safe with rapid updates: each new value restarts from whatever is currently shown. */
function BidAmount({ value, className }) {
  const n = Number(value);
  const ref = useRef(null);
  const prev = useRef(n);
  const shownRef = useRef(n);
  const [disp, setDisp] = useState(n);
  useEffect(() => {
    const from = shownRef.current;
    if (from === n) return;
    if (n > prev.current && !reducedMotion()) {
      ref.current?.getAnimations?.().forEach(a => a.cancel());
      ref.current?.animate?.(
        [{ transform: 'scale(1)' }, { transform: 'scale(1.09)', offset: 0.35 }, { transform: 'scale(1)' }],
        { duration: 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
    }
    prev.current = n;
    if (reducedMotion()) { shownRef.current = n; setDisp(n); return; }
    let raf;
    const t0 = performance.now();
    const tick = t => {
      const k = Math.min(1, (t - t0) / 450);
      const v = k < 1 ? from + (n - from) * (1 - Math.pow(1 - k, 3)) : n;
      shownRef.current = v;
      setDisp(v);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [n]);
  return <div ref={ref} className={className}>{formatCurrency(disp === n ? n : Math.round(disp))}</div>;
}

/* ── 18 second player announcement (pop-out + fullscreen) ── */
function IntroOverlay({ player, seconds, onDone, leaving }) {
  const left = useCountdown(seconds, onDone);
  const nums = statList(player.stats);
  const details = [player.battingStyle, player.bowlingStyle, player.nationality, player.age && `Age ${player.age}`].filter(Boolean);
  const C = 2 * Math.PI * 42;
  return (
    <div className={`ov ov-intro${leaving ? ' out' : ''}`} style={{ '--ac': '#1e5bd8', '--dur': `${seconds}s` }}>
      <OverlayArt /><Stinger />
      <div className="ov-photo">
        <i className="ov-halo" />
        <PlayerPhoto player={player} color="#ffffff" />
      </div>
      <div className="ov-body">
        <div className="ov-kick rv" style={{ '--d': '.2s' }}><span className="dot" />Next player on the block</div>
        <div className="rv" style={{ '--d': '.35s' }}><span className="ov-role">{player.role}</span></div>
        <div className={`ov-name${dv(player.name)}`}>{player.name}</div>
        <i className="ov-line" />
        {details.length > 0 && <div className="ov-sub rv" style={{ '--d': '.9s' }}>{details.join(', ')}</div>}
        {nums.length > 0 && (
          <div className="ov-nums">
            {nums.map((n, i) => (
              <div key={n.label} className="ov-num rv" style={{ '--d': `${1 + i * 0.12}s`, '--sc': n.lc }}>
                <b style={{ color: n.lc }}><CountUp value={n.val} delay={1600 + i * 120} /></b>
                <span>{n.label}</span>
              </div>
            ))}
          </div>
        )}
        {player.basePrice != null && <div className="ov-base rv" style={{ '--d': '1.7s' }}><span>Base price</span><b>{formatCurrency(player.basePrice)}</b></div>}
      </div>
      <div className="ov-ring">
        <div className="ov-ring-box">
          <svg viewBox="0 0 100 100"><circle className="bg" cx="50" cy="50" r="42" /><circle className="fg" cx="50" cy="50" r="42" strokeDasharray={C} strokeDashoffset={C * (1 - left / seconds)} /></svg>
          <div className="ov-ring-n">{Math.ceil(left)}</div>
        </div>
        <span>Bidding opens in</span>
      </div>
      <div className="ov-bar"><i style={{ animationDuration: `${seconds}s` }} /></div>
    </div>
  );
}

/* ── sold / unsold screens (pop-out + fullscreen) ── */
function ResultOverlay({ popup, onDismiss, leaving }) {
  const ref = useRef(null);
  const sold = popup.type === 'sold';
  const { player, price, team, teamName } = popup;
  const base = popup.base ?? player.basePrice;
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;
  useEffect(() => {
    let stop = () => {};
    /* confetti fires on the SOLD impact, not at mount */
    const c = setTimeout(() => { if (sold && ref.current) stop = spawnConfetti(ref.current); }, 1250);
    const t = setTimeout(() => dismissRef.current(), RESULT_MS);
    return () => { clearTimeout(c); clearTimeout(t); stop(); };
  }, []); // eslint-disable-line
  const tc = team?.color || '#1e5bd8';
  const vars = sold
    ? { '--ac': tc, '--p1': `color-mix(in srgb, ${tc} 62%, #06102e)`, '--p2': `color-mix(in srgb, ${tc} 28%, #06102e)`, '--e1': tc }
    : { '--ac': '#c81e3a', '--p1': '#3b0f17', '--p2': '#1a2038', '--e1': '#c81e3a' };
  return (
    <div className={`ov ov-res ${sold ? 'sold' : 'unsold'}${leaving ? ' out' : ''}`} ref={ref} onClick={onDismiss} style={{ ...vars, '--dur': `${RESULT_MS / 1000}s` }}>
      <OverlayArt /><Stinger />
      <div className="ov-photo">
        <i className="ov-halo" />
        <PlayerPhoto player={player} color="#ffffff" />
      </div>
      <div className="ov-body">
        <div className="res-hero">
          {sold && <i className="res-burst" aria-hidden="true" />}
          <div className="res-title">{sold ? 'SOLD' : 'UNSOLD'}</div>
        </div>
        <i className="ov-line" />
        <div className={`ov-name sm${dv(player.name)}`}>{player.name}</div>
        {sold ? (
          <>
            <div className="res-to rv" style={{ '--d': '1s' }}>sold to</div>
            <div className="res-team rv" style={{ '--d': '1.1s' }}>
              <div className="vp-tlogo" style={{ background: team?.color || '#172038' }}>
                {team?.logo ? <img src={team.logo} alt="" /> : team?.shortName}
              </div>
              <span className={dv(teamName).trim()}>{teamName}</span>
            </div>
            <div className="res-lbl rv" style={{ '--d': '1.3s' }}>Final price</div>
            <div className="res-price rv" style={{ '--d': '1.35s' }}><CountMoney value={price} delay={1500} /></div>
            {team?.remainingBudget != null && <div className="res-sub rv" style={{ '--d': '1.5s' }}>Purse left {formatCurrency(team.remainingBudget)}</div>}
          </>
        ) : (
          <>
            <div className="res-sub rv" style={{ '--d': '1s' }}>No team placed a bid</div>
            {base != null && <div className="res-lbl rv" style={{ '--d': '1.1s' }}>Base price</div>}
            {base != null && <div className="res-price rv" style={{ '--d': '1.15s' }}>{formatCurrency(base)}</div>}
          </>
        )}
      </div>
      <div className="ov-bar"><i style={{ animationDuration: `${RESULT_MS / 1000}s` }} /></div>
    </div>
  );
}

/* ── compact modal result for normal (non-cinematic) viewing ── */
function ResultPopup({ popup, onDismiss, leaving }) {
  const ref = useRef(null);
  const sold = popup.type === 'sold';
  const { player, price, team, teamName } = popup;
  const base = popup.base ?? player.basePrice;
  useEffect(() => {
    if (!sold || !ref.current) return;
    return spawnConfetti(ref.current, { count: 80 });
  }, [sold]);
  useEffect(() => { ref.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }); }, []);
  return (
    <div className={`vp-modal${leaving ? ' out' : ''}`} ref={ref} onClick={onDismiss} role="dialog" aria-modal="true">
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
                    <small>Acquired by</small><b style={{ fontSize: '1.3rem' }}>{teamName}</b>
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

function AnnounceBanner({ seconds, onDone }) {
  const left = useCountdown(seconds, onDone);
  return (
    <div className="vp-announce">
      <div>Player announcement<small>Bidding opens shortly</small></div>
      <b className="n">{Math.ceil(left)}s</b>
      <i style={{ width: `${(left / seconds) * 100}%` }} />
    </div>
  );
}

/* ───────────────────────── first view: league slide, sponsor slides, last result ───────────────────────── */

const TIER = { Title: 'Title Partner', Associate: 'Associate Partner', Partner: 'Official Partner' };
const Mono = ({ name }) => <div className="mono">{initials(name)}</div>;

function PartnersGrid({ sponsors }) {
  return (
    <div className="lg-row">
      {sponsors.slice(0, 12).map((s, i) => {
        const src = sponsorImg(s);
        return (
          <div className="mini rv" key={s._id} style={{ '--d': `${0.35 + i * 0.05}s` }}>
            <div className="lg">{src ? <img src={src} alt="" /> : <Mono name={s.name} />}</div>
            <span>{s.name}</span>
          </div>
        );
      })}
    </div>
  );
}

/* slide 1: league banner + name, sponsors below (bare = only the sponsors) */
function LeagueSlide({ event, sponsors, bare, out }) {
  const meta = [event.season && `Season ${event.season}`, event.description].filter(Boolean).join(', ');
  return (
    <div className={`deck-in${out ? ' out' : ''}`}>
      {!bare && event.logo && <div className="rv"><Banner src={event.logo} mh="clamp(100px,26vh,280px)" mw="78vw" /></div>}
      {!bare && <div className={`lg-name rv${dv(event.name)}`} style={{ '--d': '.15s' }}>{event.name}</div>}
      {!bare && meta && <div className="lg-meta rv" style={{ '--d': '.25s' }}>{meta}</div>}
      {sponsors.length > 0 && (
        <>
          <div className="lg-h rv" style={{ '--d': '.3s' }}>{bare ? 'Our partners' : 'Official partners'}</div>
          <PartnersGrid sponsors={sponsors} />
        </>
      )}
    </div>
  );
}

function SponsorSlide({ s, out }) {
  const src = sponsorImg(s);
  return (
    <div className={`deck-in${out ? ' out' : ''}`}>
      <div className="sp-tier rv" style={{ '--d': '.1s' }}>{TIER[s.tier] || 'Official Partner'}</div>
      <div className="sp-card rv" style={{ '--d': '.2s' }}>{src ? <img src={src} alt={s.name} /> : <Mono name={s.name} />}</div>
      <div className={`sp-nm rv${dv(s.name)}`} style={{ '--d': '.35s' }}>{s.name}</div>
    </div>
  );
}

/* slides advance by themselves: each one exits (450ms) before the next enters, with a colour stinger between */
function Deck({ event, sponsors, lead }) {
  const slides = [
    ...(lead === 'league' || (lead === 'partners' && sponsors.length) ? [{ t: 'lead' }] : []),
    ...sponsors.map(s => ({ t: 'sp', s })),
  ];
  const [tick, setTick] = useState(0);
  const [out, setOut] = useState(false);
  const n = slides.length;
  const idx = n ? tick % n : 0;
  const cur = slides[idx];
  useEffect(() => {
    if (!n) return;
    setOut(false);
    const ms = slides[idx].t === 'lead' ? 8000 : 5500;
    const a = setTimeout(() => setOut(true), ms - 450);   // exit starts first
    const b = setTimeout(() => setTick(x => x + 1), ms);  // cycles forever; a single slide simply replays
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [tick, n]); // eslint-disable-line
  if (!cur) {
    return (
      <div className="deck"><div className="idle-wait">
        <div className="vp-wait-ic"><Icon name="clock" size={28} /></div>
        <div className="idle-wait-t">Waiting for the next player</div>
      </div></div>
    );
  }
  return (
    <div className="deck">
      <Stinger key={`st${tick}`} />
      {cur.t === 'lead'
        ? <LeagueSlide key={`s${tick}`} event={event} sponsors={sponsors} bare={lead === 'partners'} out={out} />
        : <SponsorSlide key={`s${tick}`} s={cur.s} out={out} />}
      {n > 1 && (
        <div className="deck-dots" style={{ position: 'absolute', bottom: 14, left: 0, right: 0, justifyContent: 'center', zIndex: 3 }}>
          {n <= 14 ? slides.map((_, k) => <i key={k} className={k === idx ? 'on' : ''} />) : <span>{idx + 1} / {n}</span>}
        </div>
      )}
    </div>
  );
}

/* last sold / unsold result stays on the left while sponsors change on the right */
function ResultSide({ last }) {
  const sold = last.status === 'Sold';
  const team = last.currentBidTeam;
  const base = last.basePrice ?? last.player?.basePrice;
  return (
    <div className="rs-panel">
      <div className="rs-kick rv" style={{ '--d': '.1s' }}><span className="dot" />Last result</div>
      <div className="rs-photo rv" style={{ '--d': '.2s' }}>
        {last.player?.imageUrl ? <img src={last.player.imageUrl} alt="" /> : <Mono name={last.player?.name} />}
      </div>
      <div className={`rs-name rv${dv(last.player?.name)}`} style={{ '--d': '.3s' }}>{last.player?.name}</div>
      <div className={`rs-badge ${sold ? 'sold' : 'unsold'} rv`} style={{ '--d': '.4s' }}>{sold ? 'SOLD' : 'UNSOLD'}</div>
      {sold ? (
        <>
          <div className="rs-team rv" style={{ '--d': '.5s' }}>
            <div className="vp-tlogo" style={{ background: team?.color || '#172038' }}>{team?.logo ? <img src={team.logo} alt="" /> : team?.shortName}</div>
            <b className={dv(team?.name).trim()}>{team?.name || team?.shortName}</b>
          </div>
          <div className="rs-price rv" style={{ '--d': '.6s' }}>{formatCurrency(last.currentBid)}</div>
        </>
      ) : (
        <div className="rs-sub rv" style={{ '--d': '.5s' }}>No bids received{base != null ? `, base price ${formatCurrency(base)}` : ''}</div>
      )}
    </div>
  );
}

/* shown on the left while the auction is paused; sponsors keep changing on the right */
function PauseSide({ player, bid, teamName }) {
  return (
    <div className="rs-panel">
      <div className="rs-kick rv" style={{ '--d': '.1s' }}><span className="dot" />Live auction</div>
      <div className="ps-icon rv" style={{ '--d': '.2s' }} aria-hidden="true"><i /><i /></div>
      <div className={`ps-title rv${dv('Auction paused')}`} style={{ '--d': '.3s' }}>Auction paused</div>
      <i className="ps-line" />
      <div className="rs-sub rv" style={{ '--d': '.5s' }}>We will be back shortly</div>
      {player && (
        <div className="ps-player rv" style={{ '--d': '.6s' }}>
          <small>On the block</small>
          <b className={dv(player.name).trim()}>{player.name}</b>
          {bid != null && teamName && <span>{formatCurrency(bid)} · {teamName}</span>}
        </div>
      )}
    </div>
  );
}

function IdleStage({ event, sponsors, last, fullscreen, paused, player, bid, teamName }) {
  const split = !!last || !!paused;
  const lead = fullscreen && !last && !paused ? 'league' : 'partners';
  let vars;
  if (paused) {
    vars = { '--p1': '#1a2a66', '--p2': '#0b1b4d', '--e1': '#ffb81c' };
  } else if (split) {
    const sold = last.status === 'Sold';
    const tc = last.currentBidTeam?.color || '#1e5bd8';
    vars = sold
      ? { '--p1': `color-mix(in srgb, ${tc} 62%, #06102e)`, '--p2': `color-mix(in srgb, ${tc} 28%, #06102e)`, '--e1': tc }
      : { '--p1': '#3b0f17', '--p2': '#1a2038', '--e1': '#c81e3a' };
  }
  return (
    <div className={`vp-idle${split ? ' split' : ''}`} style={vars}>
      <div className="art" aria-hidden="true">
        <i className="art-hatch" />
        {split && <><i className="art-l e1" /><i className="art-l e2" /><i className="art-l main"><b className="art-blob" /></i></>}
      </div>
      <div className="idle-pill"><span className="dot" />{paused ? 'Auction paused' : 'Next player coming up shortly'}</div>
      {paused ? <PauseSide player={player} bid={bid} teamName={teamName} /> : split && <ResultSide last={last} />}
      <Deck event={event} sponsors={sponsors} lead={lead} />
    </div>
  );
}

/* ───────────────────────── page ───────────────────────── */

function ViewerMain({ token }) {
  useInjectedStyles();

  const rootRef = useRef(null);
  const [theme, setTheme] = useState(() => {
    try { const t = localStorage.getItem('vp-theme'); if (t) return t; } catch {}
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

  const [intro, setIntro] = useState(null);
  const cinematic = fullscreen && (!CINEMA_NEEDS_POPOUT || isPopout);
  const cinemaRef = useRef(false);
  cinemaRef.current = cinematic;

  /* overlays stay mounted while their exit animation plays */
  const [popupShown, popupLeaving] = useExitable(popup && cinematic ? popup : null, 600);
  const [introShown, introLeaving] = useExitable(intro && cinematic && !popup ? intro : null, 600);
  const [modalShown, modalLeaving] = useExitable(popup && !cinematic ? popup : null, 250);

  const loadedRef = useRef(false);
  const seenRef = useRef(new Set());
  const prevStatusRef = useRef(null);
  const prevPlayerIdRef = useRef(null);
  const shownPopupRef = useRef(null);

  /* theme: persist + sync browser UI colour */
  useEffect(() => {
    try { localStorage.setItem('vp-theme', theme); } catch {}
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
      const isNewPlayer = curr?.player?._id && curr.player._id !== prevPlayerIdRef.current;
      if (loadedRef.current && isNewPlayer && !['sold', 'unsold'].includes(st(curr.status))) {
        setIntro(curr.player);
      }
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
          setIntro(null);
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
      prevPlayerIdRef.current = curr?.player?._id ?? null;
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
    const load = () => api.getSponsors({ token }).then(r => { if (alive) setSponsors(Array.isArray(r) ? r : []); }).catch(() => {});
    load();
    const id = setInterval(load, 60000);
    return () => { alive = false; clearInterval(id); };
  }, [token]);

  useEffect(() => {
    fetchData();
    const id = setInterval(fetchData, 3000);
    return () => clearInterval(id);
  }, [fetchData]);

  useEffect(() => {
    if (data?.event?.name) document.title = `${data.event.name}, Live auction`;
  }, [data?.event?.name]);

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
    const tcol = bt?.color || 'var(--bid)';
    const leading = !sold && !unsold && !!sess.currentBidTeamName;
    return (
      <div className={`vp-bid${sold ? ' sold' : unsold ? ' unsold' : ''}${leading ? ' hot' : ''}`} style={{ '--tc': tcol }}>
        {leading && <i className="vp-bid-flash" key={sess.currentBidTeamName} aria-hidden="true" />}
        <div>
          <div className="vp-bid-label">{sold ? 'Sold for' : unsold ? 'Unsold at base price' : sess.currentBidTeam ? 'Current bid' : 'Base price'}</div>
          <BidAmount className="vp-bid-amt" value={unsold ? p.basePrice : sess.currentBid} />
        </div>
        {unsold ? (
          <div className="vp-bidder"><div><b>No bids received</b></div></div>
        ) : sess.currentBidTeamName ? (
          <div className="vp-bidder" key={sess.currentBidTeamName}>
            <div className="vp-tlogo" style={{ background: bt?.color || 'var(--surface2)' }}>{bt?.logo ? <img src={bt.logo} alt="" /> : bt?.shortName}</div>
            <div>
              <small>{sold ? 'Acquired by' : 'Leading team'}</small>
              <b className={dv(sess.currentBidTeamName).trim()}>{sess.currentBidTeamName}</b>
              <small>{sold && bt?.remainingBudget != null ? `Purse left ${formatCurrency(bt.remainingBudget)}` : `${sess.bids?.length ?? 0} bid${sess.bids?.length === 1 ? '' : 's'}`}</small>
            </div>
          </div>
        ) : <small style={{ color: 'var(--muted)', fontSize: 'clamp(13px,1.3vw,18px)' }}>Waiting for the first bid</small>}
      </div>
    );
  };

  const nums = statList(p?.stats);
  const bidRows = sess?.bids?.length ? [...sess.bids].reverse().slice(0, 5) : [];
  const toolsJsx = (
    <div className="vp-tools">
      <div className={`vp-live${live && !paused ? '' : ' idle'}`}>
        {live && !paused && <span className="vp-dot" />}
        {paused ? 'Paused' : live ? 'Live' : 'Not live'}
      </div>
      {!fullscreen && <div className="vp-clock">{lastUpdated?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div>}
      {!fullscreen && installEvt && !isPopout && <button className="vp-ibtn vp-hide-m" onClick={install} title="Install as app" aria-label="Install as app"><Icon name="install" /></button>}
      {!fullscreen && !isPopout && <button className="vp-ibtn vp-hide-m" onClick={popOut} title="Open in separate window" aria-label="Open in separate window"><Icon name="popout" /></button>}
      <button className="vp-ibtn" onClick={toggleFullscreen} title={fullscreen ? 'Exit full screen' : 'Full screen'} aria-label="Full screen"><Icon name={fullscreen ? 'shrink' : 'expand'} /></button>
      <button className="vp-ibtn" onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} aria-label="Toggle theme">
        <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
      </button>
    </div>
  );

  return (
    <div className={`vp${fullscreen ? ' fs' : ''}${isPopout ? ' popout' : ''}`} data-theme={theme} ref={rootRef} style={{ '--rc': roleColor }}>
      {fullscreen && <FsBackdrop accent={live ? roleColor : '#1e5bd8'} />}

      {popupShown && <ResultOverlay key={`${popupShown.player._id}-${popupShown.type}`} popup={popupShown} leaving={popupLeaving} onDismiss={() => setPopup(null)} />}
      {introShown && <IntroOverlay key={introShown._id} player={introShown} leaving={introLeaving} seconds={ANNOUNCE_SECONDS} onDone={() => setIntro(null)} />}

      {fullscreen ? (
        <header className="fs-top">
          <div className="fs-brand">
            {event.logo && <Banner src={event.logo} mh="clamp(48px,10vh,100px)" mw="36vw" />}
            <div style={{ minWidth: 0 }}>
              <div className={`fs-name${dv(event.name)}`}>{event.name}</div>
              <div className="fs-sub">Live auction{event.season ? `, season ${event.season}` : ''}</div>
            </div>
          </div>
          {toolsJsx}
        </header>
      ) : (
        <>
          <header className="vp-head">
            <div className="vp-brand"><div className="vp-kicker">Live auction{event.season ? `, season ${event.season}` : ''}</div></div>
            {toolsJsx}
          </header>
          <section className={`vp-hero${p ? ' compact' : ''}`}>
            {event.logo && <div className="vp-hero-bg" style={{ backgroundImage: `url(${event.logo})` }} />}
            <div className="vp-hero-banner">
              {event.logo ? <Banner src={event.logo} alt={event.name} mh={p ? '84px' : 'clamp(140px,28vh,320px)'} mw={p ? 'min(440px,42vw)' : '100%'} /> : <div className="vp-logo" style={{ width: 72, height: 72 }}><Icon name="bat" size={34} /></div>}
            </div>
            <div className="vp-hero-text">
              <div className={`vp-hero-name${dv(event.name)}`}>{event.name}</div>
              {(event.season || event.description) && <div className="vp-hero-meta">{[event.season && `Season ${event.season}`, event.description].filter(Boolean).join(', ')}</div>}
            </div>
          </section>
          <section className="vp-strip" aria-label="Auction progress">
            {[['Sold', stats.sold, 'var(--ok)'], ['Unsold', stats.unsold, 'var(--bad)'], ['Available', stats.available, 'var(--warn)'], ['Total', stats.total, 'var(--text)']].map(([l, v, c]) => (
              <div key={l} className="vp-stat"><b style={{ color: c }}>{v}</b><span>{l}</span></div>
            ))}
          </section>
        </>
      )}

      <main className="vp-main">
        {modalShown && <ResultPopup popup={modalShown} leaving={modalLeaving} onDismiss={() => setPopup(null)} />}
        <div className="vp-stage">
          {p && !paused ? (
            <>
              <div className="vp-photo" key={`ph-${p._id}`}>
                <PlayerPhoto player={p} color={roleColor} />
                {live && !paused && <div className="vp-badge live"><span className="vp-dot" />Bidding live</div>}
                {status === 'Sold' && <div className="vp-badge sold"><Icon name="check" size={14} />Sold</div>}
                {status === 'Unsold' && <div className="vp-badge unsold"><Icon name="x" size={14} />Unsold</div>}
              </div>
              <div className="vp-info" key={`in-${p._id}`}>
                {intro?._id === p._id && !cinematic && !popup && <AnnounceBanner seconds={ANNOUNCE_SECONDS} onDone={() => setIntro(null)} />}
                <div>
                  <span className="vp-role" style={{ background: `${roleColor}22`, color: roleColor }}>{p.role}</span>
                  <div className={`vp-name${dv(p.name)}`}>{p.name}</div>
                  {details.length > 0 && <div className="vp-sub">{details.join(', ')}</div>}
                </div>
                {renderBid()}
                {bidRows.length > 0 && (
                  <div>
                    <div className="vp-sec">Latest bids</div>
                    <div className="vp-hist">
                      {bidRows.map((b, i) => (
                        <div key={`${b.teamName}-${b.amount}-${i}`} className={`vp-hist-row${i === 0 ? ' top' : ''}`}><span className={dv(b.teamName).trim()}>{b.teamName}</span><span>{formatCurrency(b.amount)}</span></div>
                      ))}
                    </div>
                  </div>
                )}
                {nums.length > 0 && (
                  <div>
                    <div className="vp-sec">Career record</div>
                    <div className="vp-numbers">{nums.map(n => <div key={n.label} className="vp-num"><b style={{ color: n.color }}>{n.val}</b><span>{n.label}</span></div>)}</div>
                  </div>
                )}
                {p.basePrice != null && !bidRows.length && <div className="vp-sub" style={{ marginTop: 0 }}>Base price {formatCurrency(p.basePrice)}</div>}
              </div>
            </>
          ) : (
            <IdleStage event={event} sponsors={sponsors} last={history[0]} fullscreen={fullscreen} paused={paused} player={p} bid={sess?.currentBidTeamName ? sess.currentBid : null} teamName={sess?.currentBidTeamName} />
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
          <button className="vp-teams-btn" onClick={() => setPanelOpen(true)}><Icon name="teams" size={14} />Teams</button>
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
  );
}

/* The viewer address also carries the two public pages, so no router change is needed:
   /viewer/team                 -> team portal (login with the team code)
   /viewer/register-<TOKEN>     -> player self registration
   anything else                -> the live auction viewer */
export default function ViewerPage({ token }) {
  const t = String(token || '');
  if (t.toLowerCase() === 'team') return <TeamPortal />;
  if (/^register-/i.test(t)) return <RegisterPage token={t.replace(/^register-/i, '').toUpperCase()} />;
  return <ViewerMain token={token} />;
}