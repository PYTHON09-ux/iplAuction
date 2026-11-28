import { useEffect, useState, useRef, useCallback } from 'react';
import { api, formatCurrency, ROLE_COLORS, sponsorImg } from '../utils/api';
import { ANNOUNCE_SECONDS } from '../utils/announce';
import ChatPanel from '../components/ChatPanel.jsx';

/* ───────────────────────── helpers ───────────────────────── */

function spawnConfetti(container) {
  const colors = ['#fbbf24', '#34d399', '#38bdf8', '#fb923c', '#f87171', '#a78bfa', '#ffffff'];
  for (let i = 0; i < 110; i++) {
    const el = document.createElement('div');
    const size = 5 + Math.random() * 9;
    const rect = Math.random() > 0.5;
    const dur = 1.8 + Math.random() * 1.4;
    const delay = Math.random() * 0.7;
    el.style.cssText = `position:absolute;top:-20px;left:${Math.random() * 100}%;width:${rect ? size : size * 0.45}px;height:${rect ? size * 0.4 : size}px;background:${colors[i % colors.length]};border-radius:${rect ? 2 : 50}%;animation:vpConfetti ${dur}s ${delay}s ease-in forwards;pointer-events:none;z-index:1;`;
    container.appendChild(el);
    setTimeout(() => el.remove(), (dur + delay) * 1000 + 300);
  }
}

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
  s.matches > 0 && { label: 'Matches', val: s.matches, color: '#cbd5e1' },
  s.runs > 0 && { label: 'Runs', val: s.runs, color: '#38bdf8' },
  s.wickets > 0 && { label: 'Wickets', val: s.wickets, color: '#f87171' },
  s.average > 0 && { label: 'Average', val: s.average, color: '#fbbf24' },
  s.strikeRate > 0 && { label: 'Strike rate', val: s.strikeRate, color: '#fb923c' },
  s.economy > 0 && { label: 'Economy', val: s.economy, color: '#a78bfa' },
].filter(Boolean);

const RESULT_MS = 7000;
/* Cinematic mode runs only in the pop-out window while fullscreen.
   Set to false to also run it in a normal tab when fullscreen. */
const CINEMA_NEEDS_POPOUT = true;

/* ───────────────────────── styles ───────────────────────── */

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap');
.vp,.vp *,.vp *::before,.vp *::after{box-sizing:border-box}
.vp{
  --disp:'Barlow Condensed','Arial Narrow',sans-serif;--body:'Inter',system-ui,sans-serif;
  --r:16px;--r-sm:10px;--sab:env(safe-area-inset-bottom,0px);--sat:env(safe-area-inset-top,0px);
  --bg:#0a0f1c;--surface:#111a2e;--surface2:#18233b;--line:rgba(255,255,255,.08);--line2:rgba(255,255,255,.16);
  --text:#eaf0fb;--muted:#98a7c4;--faint:#64738f;
  --ok:#34d399;--ok-bg:rgba(52,211,153,.12);--ok-line:rgba(52,211,153,.35);
  --bad:#f87171;--bad-bg:rgba(248,113,113,.12);--bad-line:rgba(248,113,113,.32);
  --warn:#fbbf24;--warn-bg:rgba(251,191,36,.12);--bid:#fbbf24;--rc:#fbbf24;
  --shadow:0 12px 40px rgba(0,0,0,.45);--scrim:rgba(4,7,14,.78);
  color-scheme:dark;
}
.vp[data-theme=light]{
  --bg:#edf1f7;--surface:#ffffff;--surface2:#f2f5fa;--line:rgba(15,23,42,.09);--line2:rgba(15,23,42,.2);
  --text:#0f172a;--muted:#51607b;--faint:#8793ab;
  --ok:#0f9d6a;--ok-bg:rgba(15,157,106,.1);--ok-line:rgba(15,157,106,.35);
  --bad:#d6453d;--bad-bg:rgba(214,69,61,.09);--bad-line:rgba(214,69,61,.3);
  --warn:#b7791f;--warn-bg:rgba(245,166,35,.15);--bid:#b45309;
  --shadow:0 12px 36px rgba(15,23,42,.14);--scrim:rgba(15,23,42,.55);
  color-scheme:light;
}
.vp{position:relative;height:100vh;height:100dvh;display:flex;flex-direction:column;overflow:hidden;background:var(--bg);color:var(--text);font-family:var(--body);-webkit-font-smoothing:antialiased;font-size:14px}
.vp button{font-family:inherit;color:inherit}
.vp :focus-visible{outline:2px solid var(--bid);outline-offset:2px}

@keyframes vpConfetti{to{transform:translateY(105vh) rotate(720deg);opacity:0}}
@keyframes vpPulse{50%{opacity:.35;transform:scale(.75)}}
@keyframes vpFade{from{opacity:0}to{opacity:1}}
@keyframes vpSheet{from{transform:translateY(100%)}to{transform:none}}
@keyframes vpPop{from{opacity:0;transform:scale(.94) translateY(10px)}to{opacity:1;transform:none}}
@keyframes vpSpin{to{transform:rotate(360deg)}}
@keyframes vpBump{0%{transform:scale(1)}40%{transform:scale(1.06)}100%{transform:scale(1)}}
@keyframes rvUp{from{opacity:0;transform:translateY(26px)}to{opacity:1;transform:none}}
@keyframes rvMask{from{clip-path:inset(0 100% 0 0);opacity:.2}to{clip-path:inset(0 -2% 0 0);opacity:1}}
@keyframes rvSlam{0%{opacity:0;transform:scale(1.5);filter:blur(10px)}60%{opacity:1;filter:blur(0)}100%{transform:none;filter:none;opacity:1}}
@keyframes lineGrow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes phRise{from{opacity:0;transform:translateY(7%) scale(.97)}to{opacity:1;transform:none}}
@keyframes phKen{from{transform:scale(1)}to{transform:scale(1.05)}}
@keyframes ovIn{from{opacity:0}to{opacity:1}}
@keyframes ovOut{to{opacity:0;transform:scale(1.02)}}
@keyframes scOn{to{opacity:1}}
@keyframes scSway{from{transform:rotate(var(--rot))}to{transform:rotate(calc(var(--rot) * .55))}}
@keyframes scSpin{to{transform:rotate(360deg)}}
@keyframes scRise{0%{opacity:0;transform:translateY(0)}12%{opacity:.85}100%{opacity:0;transform:translateY(-110vh)}}
@keyframes spMarq{to{transform:translateX(-50%)}}
@keyframes spGlint{0%,55%{transform:translateX(-130%)}100%{transform:translateX(130%)}}
@keyframes barDown{from{width:100%}to{width:0}}
@media (prefers-reduced-motion:reduce){.vp *,.ov *{animation-duration:.01ms!important;animation-iteration-count:1!important;animation-delay:0s!important}}

/* ── scene: night stadium (used by overlays, idle and fullscreen) ── */
.sc{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:0;background:radial-gradient(120% 90% at 50% 0%,color-mix(in srgb,var(--ac,#10b981) 24%,#0d1530) 0%,#070b18 72%)}
.sc-beam{position:absolute;top:-25%;width:46%;height:150%;opacity:0;background:linear-gradient(180deg,rgba(255,255,255,.26),rgba(255,255,255,.05) 55%,transparent 82%);clip-path:polygon(43% 0,57% 0,100% 100%,0 100%);filter:blur(7px);transform-origin:50% 0;transform:rotate(var(--rot));animation:scOn 1.3s ease .15s forwards,scSway 10s ease-in-out 1.4s infinite alternate}
.sc-beam.l{left:-8%;--rot:-15deg}.sc-beam.r{right:-8%;--rot:15deg}
.sc-rays{position:absolute;left:28%;top:46%;width:150vmax;height:150vmax;margin:-75vmax 0 0 -75vmax;background:repeating-conic-gradient(from 0deg,rgba(255,255,255,.1) 0 4deg,transparent 4deg 14deg);-webkit-mask-image:radial-gradient(circle,#000 0,transparent 52%);mask-image:radial-gradient(circle,#000 0,transparent 52%);animation:scSpin 60s linear infinite}
.sc-ball{position:absolute;right:-9%;top:50%;width:min(78vh,60vw);margin-top:min(-39vh,-30vw);color:var(--ac,#10b981);opacity:.12;animation:scSpin 90s linear infinite}
.sc-pitch{position:absolute;left:-25%;right:-25%;bottom:-6%;height:48%;background:repeating-linear-gradient(90deg,rgba(16,185,129,.22) 0 5%,rgba(16,185,129,.07) 5% 10%);transform:perspective(620px) rotateX(64deg);transform-origin:50% 100%;-webkit-mask-image:linear-gradient(to top,#000 5%,transparent 88%);mask-image:linear-gradient(to top,#000 5%,transparent 88%)}
.sc-dust b{position:absolute;bottom:-10px;left:var(--x);width:var(--s);height:var(--s);border-radius:50%;background:#fde68a;opacity:0;animation:scRise 9s linear var(--d) infinite}
.sc-vig{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,transparent 50%,rgba(0,0,0,.6))}

/* ── cinematic overlays ── */
.ov{position:fixed;inset:0;z-index:9500;display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);color:#fff;overflow:hidden;background:#070b18;animation:ovIn .5s ease both,ovOut .6s ease calc(var(--dur,6s) - .6s) forwards}
.ov>*:not(.sc){position:relative;z-index:2}
.ov-photo{display:flex;align-items:flex-end;justify-content:center;min-height:0}
.ov-photo img{width:100%;height:100%;object-fit:contain;object-position:center bottom;filter:drop-shadow(0 22px 40px rgba(0,0,0,.6));animation:phRise 1s cubic-bezier(.22,1,.36,1) .25s both,phKen var(--dur,12s) ease-out .3s both;transform-origin:center bottom}
.ov-photo .vp-photo-bg{display:none}
.ov-photo .vp-photo-fb{font-size:clamp(7rem,18vw,16rem);opacity:.3;color:#fff}
.ov-halo{position:absolute!important;z-index:1!important;left:50%;bottom:6%;width:min(88%,70vh);aspect-ratio:1;transform:translateX(-50%);border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.3) 0,color-mix(in srgb,var(--ac) 55%,transparent) 28%,transparent 66%);filter:blur(10px);opacity:.55}
.ov-dash{position:absolute!important;z-index:1!important;left:50%;bottom:10%;width:min(76%,62vh);aspect-ratio:1;margin-left:calc(min(76%,62vh) / -2);border-radius:50%;border:2px dashed rgba(255,255,255,.28);animation:scSpin 50s linear infinite}
.ov-photo>img,.ov-photo>.vp-photo-fb{position:relative;z-index:2}
.ov-body{display:flex;flex-direction:column;justify-content:center;gap:clamp(10px,2vh,22px);padding:clamp(24px,4vw,76px);min-width:0}
.rv{animation:rvUp .8s cubic-bezier(.22,1,.36,1) both;animation-delay:var(--d,0s)}
.ov-kick{display:flex;align-items:center;gap:10px;font-size:clamp(14px,1.5vw,22px);font-weight:600;color:rgba(255,255,255,.82)}
.dot{width:9px;height:9px;border-radius:50%;background:var(--ac,#10b981);box-shadow:0 0 12px var(--ac,#10b981);animation:vpPulse 1.3s ease-in-out infinite;flex-shrink:0}
.ov-role{display:inline-block;padding:5px 16px;border-radius:99px;font-size:clamp(12px,1.2vw,17px);font-weight:700;background:rgba(251,191,36,.16);color:#fbbf24;border:1px solid rgba(251,191,36,.4)}
.ov-name{font-family:var(--disp);font-weight:800;line-height:.92;font-size:clamp(3.2rem,8.2vw,9.6rem);text-shadow:0 6px 30px rgba(0,0,0,.5);animation:rvMask 1s cubic-bezier(.22,1,.36,1) .5s both}
.ov-name.sm{font-size:clamp(2.2rem,5vw,5.6rem);animation-delay:.9s}
.ov-line{display:block;height:4px;width:min(240px,45%);border-radius:2px;background:linear-gradient(90deg,var(--ac),#fbbf24);transform-origin:left;animation:lineGrow .9s cubic-bezier(.22,1,.36,1) .45s both}
.ov-sub{font-size:clamp(14px,1.7vw,24px);color:rgba(255,255,255,.78)}
.ov-nums{display:grid;grid-template-columns:repeat(auto-fit,minmax(112px,1fr));gap:12px}
.ov-num{padding:clamp(10px,1.6vh,18px) 16px;border-radius:14px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.18);backdrop-filter:blur(8px)}
.ov-num b{display:block;font-family:var(--disp);font-weight:800;line-height:1;font-size:clamp(2rem,4.2vw,4.6rem);font-variant-numeric:tabular-nums}
.ov-num span{font-size:clamp(12px,1.2vw,17px);color:rgba(255,255,255,.7)}
.ov-base{display:inline-flex;align-items:baseline;gap:12px;align-self:flex-start;padding:8px 20px;border-radius:14px;background:linear-gradient(120deg,rgba(251,191,36,.22),rgba(251,191,36,.06));border:1px solid rgba(251,191,36,.45)}
.ov-base span{font-size:clamp(13px,1.3vw,18px);color:rgba(255,255,255,.8)}
.ov-base b{font-family:var(--disp);font-size:clamp(1.8rem,3.4vw,3.8rem);font-weight:800;color:#fbbf24}
.ov-ring{position:absolute!important;z-index:5!important;top:clamp(14px,3vh,34px);right:clamp(14px,3vw,40px);display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 14px;border-radius:18px;background:rgba(7,11,24,.55);border:1px solid rgba(255,255,255,.16);backdrop-filter:blur(8px);font-size:clamp(11px,1.1vw,15px);font-weight:600}
.ov-ring-box{position:relative;width:clamp(70px,8vw,112px);height:clamp(70px,8vw,112px)}
.ov-ring svg{width:100%;height:100%;transform:rotate(-90deg)}
.ov-ring circle{fill:none;stroke-width:7}
.ov-ring .bg{stroke:rgba(255,255,255,.2)}
.ov-ring .fg{stroke:#fbbf24;stroke-linecap:round;transition:stroke-dashoffset .2s linear}
.ov-ring-n{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:var(--disp);font-weight:800;font-size:clamp(1.9rem,3.4vw,3.4rem)}
.ov-bar{position:absolute!important;left:0;right:0;bottom:0;height:4px;background:rgba(255,255,255,.12);z-index:5!important}
.ov-bar i{display:block;height:100%;background:linear-gradient(90deg,var(--ac),#fbbf24);animation:barDown 6s linear forwards}
/* result screens */
.res-title{font-family:var(--disp);font-weight:800;line-height:.88;letter-spacing:.02em;font-size:clamp(4.6rem,12vw,13rem);background:linear-gradient(180deg,#fff 20%,#fbbf24);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 8px 30px rgba(0,0,0,.45));animation:rvSlam .8s cubic-bezier(.22,1,.36,1) .2s both}
.ov-res.unsold .res-title{background:linear-gradient(180deg,#fff 20%,#f87171)}
.res-to{font-size:clamp(14px,1.6vw,22px);color:rgba(255,255,255,.75)}
.res-team{display:flex;align-items:center;gap:clamp(14px,2vw,30px);align-self:flex-start;max-width:100%;padding:clamp(10px,1.6vh,18px) clamp(16px,2.4vw,34px) clamp(10px,1.6vh,18px) clamp(10px,1.6vh,18px);border-radius:22px;background:linear-gradient(120deg,color-mix(in srgb,var(--ac) 70%,#000),color-mix(in srgb,var(--ac) 30%,#000));border:1px solid rgba(255,255,255,.28);box-shadow:0 18px 50px color-mix(in srgb,var(--ac) 45%,transparent)}
.res-team .vp-tlogo{width:clamp(60px,7.5vw,120px);height:clamp(60px,7.5vw,120px);border-radius:18px;font-size:1.6rem;border:2px solid rgba(255,255,255,.4)}
.res-team span{font-family:var(--disp);font-weight:800;line-height:1;font-size:clamp(2.2rem,5.6vw,6.4rem);min-width:0;overflow-wrap:anywhere}
.res-price{font-family:var(--disp);font-weight:800;line-height:1;font-size:clamp(3.4rem,8.6vw,9.6rem);color:#fbbf24;text-shadow:0 8px 30px rgba(0,0,0,.4)}
.ov-res.unsold .res-price{color:#fff;font-size:clamp(2.4rem,5vw,6rem)}
.res-sub{font-size:clamp(14px,1.6vw,24px);color:rgba(255,255,255,.78)}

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
.vp-hero-banner{position:relative;z-index:1;flex:0 1 48%;align-self:stretch;display:flex;align-items:center;justify-content:center;min-width:0}
.vp-hero-banner img{max-width:100%;max-height:clamp(140px,25vh,290px);object-fit:contain;border-radius:12px;box-shadow:0 14px 40px rgba(0,0,0,.45)}
.vp-hero.compact .vp-hero-banner{flex:0 0 auto;align-self:auto}
.vp-hero.compact .vp-hero-banner img{max-height:68px;max-width:220px;border-radius:8px}
.vp-hero-text{position:relative;z-index:1;min-width:0;flex:1}
.vp-hero-name{font-family:var(--disp);font-weight:800;line-height:.95;font-size:clamp(2.4rem,6vw,6.2rem);text-shadow:0 4px 24px rgba(0,0,0,.4)}
.vp-hero.compact .vp-hero-name{font-size:clamp(1.5rem,2.8vw,2.6rem)}
.vp-hero-meta{margin-top:10px;color:rgba(255,255,255,.78);font-size:clamp(13px,1.4vw,19px)}
.vp-hero.compact .vp-hero-meta{margin-top:4px;font-size:13px}
.vp-logo{border-radius:14px;background:rgba(255,255,255,.12);display:flex;align-items:center;justify-content:center;color:#fbbf24}

/* ── sponsor bar ── */
.sp-bar{position:relative;z-index:1;display:flex;align-items:stretch;flex-shrink:0;height:64px;margin:0 18px 10px;border-radius:14px;overflow:hidden;background:linear-gradient(180deg,#111b36,#0a1224);border:1px solid rgba(255,255,255,.1);box-shadow:0 8px 24px rgba(0,0,0,.2);color:#fff}
.sp-lead{position:relative;flex:0 0 auto;display:flex;align-items:center;gap:14px;padding:0 22px 0 18px;overflow:hidden;background:linear-gradient(120deg,rgba(251,191,36,.2),rgba(251,191,36,.04));border-right:1px solid rgba(251,191,36,.4)}
.sp-lead::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 42%,rgba(255,255,255,.22) 50%,transparent 58%);transform:translateX(-130%);animation:spGlint 6s ease-in-out infinite}
.sp-label{font-size:12px;font-weight:600;color:#fbbf24;line-height:1.15;max-width:78px}
.sp-tile{height:42px;min-width:60px;padding:5px 12px;border-radius:9px;background:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.sp-tile img{max-height:100%;max-width:140px;object-fit:contain}
.sp-mono{width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;font-family:var(--disp);font-weight:800;font-size:1.1rem;background:linear-gradient(135deg,#fbbf24,#f59e0b);color:#1a1200}
.sp-name{font-weight:600;font-size:14px;color:#e8eefc;white-space:nowrap}
.sp-mark{display:flex;align-items:center;gap:10px}
.sp-wrap{flex:1;min-width:0;display:flex;align-items:center;overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 32px,#000 calc(100% - 32px),transparent);mask-image:linear-gradient(90deg,transparent,#000 32px,#000 calc(100% - 32px),transparent)}
.sp-track{display:flex;align-items:center;width:max-content;animation:spMarq 40s linear infinite}
.sp-wrap:hover .sp-track{animation-play-state:paused}
.sp-item{display:flex;align-items:center;padding:0 24px;position:relative}
.sp-item::after{content:"";position:absolute;right:0;top:50%;height:26px;width:1px;margin-top:-13px;background:rgba(255,255,255,.16)}

/* ── sponsor wall (between players) ── */
.wall{display:flex;flex-direction:column;align-items:center;gap:clamp(12px,2.6vh,28px);width:100%;max-width:1200px}
.wall-sec{width:100%;display:flex;flex-direction:column;align-items:center;gap:12px}
.wall-h{display:flex;align-items:center;gap:14px;width:100%;font-size:clamp(12px,1.2vw,15px);font-weight:600;color:rgba(255,255,255,.72)}
.wall-h::before,.wall-h::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.3),transparent)}
.wall-title{display:flex;gap:16px;flex-wrap:wrap;justify-content:center;width:100%}
.wgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(clamp(120px,13vw,200px),1fr));gap:12px;width:100%}
.wcard{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;padding:12px 14px;border-radius:16px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);backdrop-filter:blur(8px);transition:transform .6s cubic-bezier(.22,1,.36,1),box-shadow .6s,border-color .6s;animation:rvUp .7s cubic-bezier(.22,1,.36,1) both;animation-delay:var(--d,0s);min-width:0}
.wcard .lg{width:100%;height:clamp(42px,8.5vh,92px);display:flex;align-items:center;justify-content:center;background:#fff;border-radius:11px;padding:8px 14px}
.wcard .lg img{max-width:100%;max-height:100%;object-fit:contain}
.wcard .lg.mono{background:linear-gradient(135deg,rgba(251,191,36,.28),rgba(251,191,36,.06));color:#fbbf24;font-family:var(--disp);font-weight:800;font-size:clamp(1.8rem,3vw,2.8rem)}
.wcard .nm{font-size:clamp(12px,1.15vw,16px);font-weight:600;color:#e8eefc;text-align:center;overflow-wrap:anywhere}
.wcard.hot{transform:translateY(-5px) scale(1.04);border-color:#fbbf24;box-shadow:0 0 0 1px rgba(251,191,36,.5),0 16px 44px rgba(251,191,36,.18)}
.wcard.big{padding:clamp(12px,2vh,22px) clamp(18px,2.4vw,34px);min-width:clamp(220px,26vw,380px);border-color:rgba(251,191,36,.55);background:linear-gradient(160deg,rgba(251,191,36,.16),rgba(255,255,255,.04))}
.wcard.big .lg{height:clamp(64px,13vh,140px)}
.wcard.big .nm{font-family:var(--disp);font-size:clamp(1.4rem,2.6vw,2.8rem);font-weight:800;color:#fff}
.wdots{display:flex;gap:7px}
.wdots i{width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.28)}
.wdots i.on{background:#fbbf24;width:20px;border-radius:4px}

/* ── idle stage ── */
.vp-idle{position:relative;grid-column:1/-1;overflow:hidden;border-radius:var(--r);border:1px solid var(--line);display:flex;align-items:center;justify-content:center;padding:clamp(16px,3vh,34px);min-height:0;color:#fff}
.idle-in{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:clamp(10px,2.2vh,24px);width:100%;max-height:100%;text-align:center}
.idle-brand{display:flex;align-items:center;gap:clamp(14px,2vw,28px)}
.idle-brand img{max-height:clamp(60px,14vh,150px);max-width:34vw;object-fit:contain;border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.4)}
.idle-name{font-family:var(--disp);font-weight:800;line-height:.95;font-size:clamp(2rem,5vw,5.4rem);text-align:left}
.idle-pill{display:inline-flex;align-items:center;gap:10px;padding:7px 18px;border-radius:99px;font-size:clamp(12px,1.3vw,17px);font-weight:600;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.2);backdrop-filter:blur(6px)}
.idle-wait{display:flex;flex-direction:column;align-items:center;gap:12px;padding:20px}
.idle-wait-t{font-family:var(--disp);font-weight:800;font-size:clamp(2rem,4vw,4rem)}
.vp-wait-ic{width:68px;height:68px;border-radius:50%;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.2);display:flex;align-items:center;justify-content:center}
.idle-last{display:flex;align-items:center;gap:14px;flex-wrap:wrap;justify-content:center;padding:10px 20px;border-radius:14px;background:rgba(7,11,24,.55);border:1px solid rgba(255,255,255,.16);backdrop-filter:blur(8px);font-size:clamp(13px,1.3vw,17px)}
.idle-last small{color:rgba(255,255,255,.65)}
.idle-last b{font-weight:700}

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
.vp-bid-amt{font-family:var(--disp);font-size:clamp(3.2rem,6.4vw,7rem);font-weight:800;line-height:1;color:var(--bid);font-variant-numeric:tabular-nums;animation:vpBump .35s ease}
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
.vp-hist-row.top{background:var(--ok-bg);border-color:var(--ok-line);color:var(--ok);animation:vpBump .35s ease}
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
.vp-modal{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;background:var(--scrim);animation:vpFade .2s ease;overflow:hidden}
.vp-pop{position:relative;z-index:2;width:100%;max-width:460px;background:var(--surface);border:1px solid var(--line2);border-radius:22px;overflow:hidden;box-shadow:var(--shadow);animation:vpPop .3s cubic-bezier(.22,1,.36,1)}
.vp-pop-bar{height:4px}.vp-pop.sold .vp-pop-bar{background:var(--ok)}.vp-pop.unsold .vp-pop-bar{background:var(--bad)}
.vp-pop-img{position:relative;height:clamp(150px,28vh,250px);display:flex;align-items:flex-end;justify-content:center;overflow:hidden;background:var(--surface2)}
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
.vp.fs,.vp.fs[data-theme=light]{--bg:#070b18;--surface:#111a2e;--surface2:#18233b;--line:rgba(255,255,255,.12);--line2:rgba(255,255,255,.2);--text:#eaf0fb;--muted:#b3c0da;--faint:#7d8ba8;--ok:#34d399;--ok-bg:rgba(52,211,153,.14);--ok-line:rgba(52,211,153,.4);--bad:#f87171;--bad-bg:rgba(248,113,113,.14);--bad-line:rgba(248,113,113,.38);--warn:#fbbf24;--warn-bg:rgba(251,191,36,.14);--bid:#fbbf24;color-scheme:dark}
.vp.fs>.sc{z-index:0}
.fs-top{position:relative;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:calc(14px + var(--sat)) 24px 12px;flex-shrink:0}
.fs-brand{display:flex;align-items:center;gap:16px;min-width:0}
.fs-brand img{height:clamp(44px,7vh,76px);max-width:22vw;object-fit:contain;border-radius:10px;box-shadow:0 6px 20px rgba(0,0,0,.4)}
.fs-name{font-family:var(--disp);font-weight:800;line-height:1;font-size:clamp(1.6rem,3vw,3rem);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fs-sub{font-size:clamp(12px,1.1vw,15px);color:var(--muted);margin-top:3px}
.vp.fs .vp-main{grid-template-columns:1fr;padding:0 24px 14px}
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
.vp.fs .vp-idle{background:transparent;border-color:transparent}
.vp.fs .vp-idle .sc{display:none}
.vp.fs .sp-bar{margin:0 24px 16px;height:clamp(60px,9vh,86px)}
.vp.fs .sp-name{font-size:clamp(14px,1.3vw,19px)}
.vp.fs .sp-tile{height:clamp(40px,6vh,58px)}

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
  .vp-hero-banner img{max-height:20vh}
  .vp-hero-name{font-size:clamp(1.9rem,9vw,3rem)}
  .vp-hero.compact{flex-direction:row;text-align:left;padding:8px 12px;gap:12px}
  .vp-hero.compact .vp-hero-banner{width:auto}
  .vp-hero.compact .vp-hero-banner img{max-height:46px;max-width:100px}
  .vp-hero.compact .vp-hero-name{font-size:1.3rem}
  .vp-hero.compact .vp-hero-meta{display:none}
  .sp-bar{margin:0 12px 8px;height:52px}
  .sp-lead{padding:0 12px;gap:8px}
  .sp-lead .sp-name,.sp-label{display:none}
  .sp-tile{height:34px;min-width:48px}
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
  .vp-idle{min-height:62vh;padding:20px 14px}
  .vp-teams-btn{display:inline-flex}
  .vp-foot{padding-bottom:calc(90px + var(--sab))}
  .ov{grid-template-columns:1fr;grid-template-rows:minmax(0,38%) minmax(0,62%)}
  .ov-body{padding:16px 20px;justify-content:flex-start;overflow:hidden}
  .ov-ring{padding:6px 10px}
  .ov-nums{grid-template-columns:repeat(3,1fr);gap:8px}
  .wgrid{grid-template-columns:repeat(2,1fr)}
  .wcard.big{min-width:0;width:100%}
  /* fullscreen on a phone keeps a fixed one-screen layout */
  .vp.fs{height:100dvh;overflow:hidden}
  .vp.fs .vp-main{display:grid;flex:1;padding:0 12px 10px}
  .vp.fs .vp-stage{display:grid;grid-template-columns:1fr;grid-template-rows:34% 1fr}
  .vp.fs .vp-photo{height:auto;min-height:0;max-height:none}
  .vp.fs .vp-info{overflow-y:auto}
  .vp.fs .sp-bar{margin:0 12px 10px;height:52px}
  .fs-top{padding:calc(10px + var(--sat)) 14px 8px}
}
@media (max-width:520px){.sp-lead .sp-label{display:none}.vp-hero-meta{font-size:12px}}
`;

function useInjectedStyles() {
  useEffect(() => {
    const old = document.getElementById('vp-v7-styles');
    if (old) old.remove();
    const s = document.createElement('style');
    s.id = 'vp-v7-styles';
    s.textContent = CSS;
    document.head.appendChild(s);
    document.getElementById('vp-v6-styles')?.remove();
    document.getElementById('vp-v5-styles')?.remove();
  }, []);
}

/* ───────────────────────── building blocks ───────────────────────── */

function Scene({ accent = '#10b981', burst = false }) {
  return (
    <div className="sc" style={{ '--ac': accent }} aria-hidden="true">
      <i className="sc-beam l" /><i className="sc-beam r" />
      {burst && <i className="sc-rays" />}
      <svg className="sc-ball" viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
        <circle cx="50" cy="50" r="46" />
        <path d="M24 16C48 38 48 62 24 84" />
        <path d="M76 16C52 38 52 62 76 84" />
        <path d="M30 14C54 38 54 62 30 86" strokeDasharray="1 4" />
        <path d="M70 14C46 38 46 62 70 86" strokeDasharray="1 4" />
      </svg>
      <i className="sc-pitch" />
      <span className="sc-dust">
        {Array.from({ length: 14 }).map((_, i) => (
          <b key={i} style={{ '--x': `${(i * 37 + 7) % 100}%`, '--d': `${(i * 0.7) % 8}s`, '--s': `${3 + (i % 4)}px` }} />
        ))}
      </span>
      <i className="sc-vig" />
    </div>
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

/* ── 18 second player announcement (pop-out + fullscreen) ── */
function IntroOverlay({ player, seconds, onDone }) {
  const left = useCountdown(seconds, onDone);
  const nums = statList(player.stats);
  const details = [player.battingStyle, player.bowlingStyle, player.nationality, player.age && `Age ${player.age}`].filter(Boolean);
  const C = 2 * Math.PI * 42;
  return (
    <div className="ov ov-intro" style={{ '--ac': '#10b981', '--dur': `${seconds}s` }}>
      <Scene accent="#10b981" />
      <div className="ov-photo">
        <i className="ov-halo" /><i className="ov-dash" />
        <PlayerPhoto player={player} color="#ffffff" />
      </div>
      <div className="ov-body">
        <div className="ov-kick rv" style={{ '--d': '.3s' }}><span className="dot" />Next player on the block</div>
        <div className="rv" style={{ '--d': '.45s' }}><span className="ov-role">{player.role}</span></div>
        <div className="ov-name">{player.name}</div>
        <i className="ov-line" />
        {details.length > 0 && <div className="ov-sub rv" style={{ '--d': '1s' }}>{details.join(', ')}</div>}
        {nums.length > 0 && (
          <div className="ov-nums">
            {nums.map((n, i) => (
              <div key={n.label} className="ov-num rv" style={{ '--d': `${1.1 + i * 0.12}s` }}>
                <b style={{ color: n.color }}><CountUp value={n.val} delay={1200 + i * 120} /></b>
                <span>{n.label}</span>
              </div>
            ))}
          </div>
        )}
        {player.basePrice != null && <div className="ov-base rv" style={{ '--d': '1.8s' }}><span>Base price</span><b>{formatCurrency(player.basePrice)}</b></div>}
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
function ResultOverlay({ popup, onDismiss }) {
  const ref = useRef(null);
  const sold = popup.type === 'sold';
  const { player, price, team, teamName } = popup;
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;
  useEffect(() => {
    if (sold && ref.current) spawnConfetti(ref.current);
    const t = setTimeout(() => dismissRef.current(), RESULT_MS);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line
  const ac = sold ? (team?.color || '#10b981') : '#ef4444';
  return (
    <div className={`ov ov-res ${sold ? 'sold' : 'unsold'}`} ref={ref} onClick={onDismiss} style={{ '--ac': ac, '--dur': `${RESULT_MS / 1000}s` }}>
      <Scene accent={ac} burst={sold} />
      <div className="ov-photo">
        <i className="ov-halo" /><i className="ov-dash" />
        <PlayerPhoto player={player} color="#ffffff" />
      </div>
      <div className="ov-body">
        <div className="res-title">{sold ? 'SOLD' : 'UNSOLD'}</div>
        <i className="ov-line" />
        <div className="ov-name sm">{player.name}</div>
        {sold ? (
          <>
            <div className="res-to rv" style={{ '--d': '1.1s' }}>sold to</div>
            <div className="res-team rv" style={{ '--d': '1.2s' }}>
              <div className="vp-tlogo" style={{ background: team?.color || '#172038' }}>
                {team?.logo ? <img src={team.logo} alt="" /> : team?.shortName}
              </div>
              <span>{teamName}</span>
            </div>
            <div className="res-price rv" style={{ '--d': '1.45s' }}>{formatCurrency(price)}</div>
            {team?.remainingBudget != null && <div className="res-sub rv" style={{ '--d': '1.6s' }}>Purse left {formatCurrency(team.remainingBudget)}</div>}
          </>
        ) : (
          <>
            <div className="res-sub rv" style={{ '--d': '1.1s' }}>No team placed a bid</div>
            <div className="res-price rv" style={{ '--d': '1.25s' }}>{formatCurrency(player.basePrice)}</div>
            <div className="res-sub rv" style={{ '--d': '1.4s' }}>Base price</div>
          </>
        )}
      </div>
      <div className="ov-bar"><i style={{ animationDuration: `${RESULT_MS / 1000}s` }} /></div>
    </div>
  );
}

/* ── compact modal result for normal (non-cinematic) viewing ── */
function ResultPopup({ popup, onDismiss }) {
  const ref = useRef(null);
  const sold = popup.type === 'sold';
  const { player, price, team, teamName } = popup;
  useEffect(() => { if (sold && ref.current) spawnConfetti(ref.current); }, [sold]);
  return (
    <div className="vp-modal" ref={ref} onClick={onDismiss} role="dialog" aria-modal="true">
      <div className={`vp-pop ${sold ? 'sold' : 'unsold'}`} onClick={e => e.stopPropagation()}>
        <div className="vp-pop-bar" />
        <div className="vp-pop-img"><PlayerPhoto player={player} color={sold ? 'var(--ok)' : 'var(--bad)'} /></div>
        <div className="vp-pop-body">
          <div className="vp-verdict"><Icon name={sold ? 'check' : 'x'} size={14} />{sold ? 'Sold' : 'Unsold'}</div>
          <h3>{player.name}</h3>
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
              <div className="vp-bid-label">Base price, no bids received</div>
              <div className="vp-pop-price">{formatCurrency(player.basePrice)}</div>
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

/* ───────────────────────── sponsors ───────────────────────── */

function SponsorMark({ s }) {
  const src = sponsorImg(s);
  return (
    <span className="sp-mark">
      {src ? <span className="sp-tile"><img src={src} alt="" /></span> : <span className="sp-mono">{initials(s.name)}</span>}
      <span className="sp-name">{s.name}</span>
    </span>
  );
}

/* slim broadcast-style bar: presenting sponsor pinned left, partners scroll */
function SponsorBar({ sponsors }) {
  const titles = sponsors.filter(s => s.tier === 'Title');
  const rest = sponsors.filter(s => s.tier !== 'Title');
  const flow = rest.length ? rest : sponsors;
  let base = flow;
  while (base.length < 6) base = base.concat(flow);
  const items = [...base, ...base];
  return (
    <section className="sp-bar" aria-label="Sponsors">
      <div className="sp-lead">
        <span className="sp-label">{titles.length && rest.length ? 'Presented by' : 'Official partners'}</span>
        {titles.length > 0 && rest.length > 0 && titles.slice(0, 2).map(s => <SponsorMark key={s._id} s={s} />)}
      </div>
      <div className="sp-wrap">
        <div className="sp-track" style={{ animationDuration: `${Math.max(30, base.length * 5)}s` }}>
          {items.map((s, i) => <div className="sp-item" key={i}><SponsorMark s={s} /></div>)}
        </div>
      </div>
    </section>
  );
}

function WallCard({ s, big, hot, d }) {
  const src = sponsorImg(s);
  return (
    <div className={`wcard${big ? ' big' : ''}${hot ? ' hot' : ''}`} style={{ '--d': `${d || 0}s` }}>
      {src ? <div className="lg"><img src={src} alt={s.name} /></div> : <div className="lg mono">{initials(s.name)}</div>}
      <div className="nm">{s.name}</div>
    </div>
  );
}

/* between players: presenting sponsor featured, partners in a tidy wall that pages and spotlights */
function SponsorWall({ sponsors, fullscreen }) {
  const titles = sponsors.filter(s => s.tier === 'Title');
  const rest = sponsors.filter(s => s.tier !== 'Title');
  const size = fullscreen ? 12 : 8;
  const pages = Math.max(1, Math.ceil(rest.length / size));
  const [page, setPage] = useState(0);
  const [hot, setHot] = useState(0);
  useEffect(() => {
    if (pages < 2) return;
    const id = setInterval(() => setPage(p => (p + 1) % pages), 9000);
    return () => clearInterval(id);
  }, [pages]);
  useEffect(() => {
    const id = setInterval(() => setHot(h => h + 1), 2800);
    return () => clearInterval(id);
  }, []);
  const slice = rest.slice(page * size, (page + 1) * size);
  const hotIdx = hot % Math.max(1, slice.length);
  return (
    <div className="wall">
      {titles.length > 0 && (
        <div className="wall-sec">
          <div className="wall-h">Presented by</div>
          <div className="wall-title">{titles.slice(0, 2).map(s => <WallCard key={s._id} s={s} big />)}</div>
        </div>
      )}
      {slice.length > 0 && (
        <div className="wall-sec">
          <div className="wall-h">{titles.length ? 'Official partners' : 'Our partners'}</div>
          <div className="wgrid" key={page}>
            {slice.map((s, i) => <WallCard key={s._id} s={s} hot={i === hotIdx && slice.length > 1} d={i * 0.06} />)}
          </div>
          {pages > 1 && <div className="wdots">{Array.from({ length: pages }).map((_, i) => <i key={i} className={i === page ? 'on' : ''} />)}</div>}
        </div>
      )}
    </div>
  );
}

function IdleStage({ event, sponsors, last, fullscreen }) {
  return (
    <div className="vp-idle">
      <Scene accent="#10b981" />
      <div className="idle-in">
        {fullscreen && (
          <div className="idle-brand">
            {event.logo && <img src={event.logo} alt="" />}
            <div className="idle-name">{event.name}</div>
          </div>
        )}
        <div className="idle-pill"><span className="dot" />Next player coming up shortly</div>
        {sponsors.length > 0 ? <SponsorWall sponsors={sponsors} fullscreen={fullscreen} /> : (
          <div className="idle-wait">
            <div className="vp-wait-ic"><Icon name="clock" size={28} /></div>
            <div className="idle-wait-t">Waiting for the next player</div>
          </div>
        )}
        {last && (
          <div className="idle-last">
            <small>Last result</small>
            <b>{last.player?.name}</b>
            <span style={{ color: last.status === 'Sold' ? '#34d399' : '#f87171', fontWeight: 600 }}>
              {last.status === 'Sold' ? `${formatCurrency(last.currentBid)} to ${last.currentBidTeam?.name || last.currentBidTeam?.shortName}` : 'Unsold'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────────────────────── page ───────────────────────── */

export default function ViewerPage({ token }) {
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
            : { type: 'unsold', player: it.player });
        }
      }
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
    return (
      <div className={`vp-bid${sold ? ' sold' : unsold ? ' unsold' : ''}`}>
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
              <b>{sess.currentBidTeamName}</b>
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
      {!fullscreen && (
        <button className="vp-ibtn" onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} aria-label="Toggle theme">
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>
      )}
    </div>
  );

  return (
    <div className={`vp${fullscreen ? ' fs' : ''}${isPopout ? ' popout' : ''}`} data-theme={theme} ref={rootRef} style={{ '--rc': roleColor }}>
      {fullscreen && <Scene accent={live ? roleColor : '#10b981'} />}

      {popup && (cinematic
        ? <ResultOverlay key={`${popup.player._id}-${popup.type}`} popup={popup} onDismiss={() => setPopup(null)} />
        : <ResultPopup popup={popup} onDismiss={() => setPopup(null)} />)}
      {intro && cinematic && !popup && <IntroOverlay key={intro._id} player={intro} seconds={ANNOUNCE_SECONDS} onDone={() => setIntro(null)} />}

      {fullscreen ? (
        <header className="fs-top">
          <div className="fs-brand">
            {event.logo && <img src={event.logo} alt="" />}
            <div style={{ minWidth: 0 }}>
              <div className="fs-name">{event.name}</div>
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
              {event.logo ? <img src={event.logo} alt={event.name} /> : <div className="vp-logo" style={{ width: 72, height: 72 }}><Icon name="bat" size={34} /></div>}
            </div>
            <div className="vp-hero-text">
              <div className="vp-hero-name">{event.name}</div>
              {(event.season || event.description) && <div className="vp-hero-meta">{[event.season && `Season ${event.season}`, event.description].filter(Boolean).join(', ')}</div>}
            </div>
          </section>
          {sponsors.length > 0 && <SponsorBar sponsors={sponsors} />}
          <section className="vp-strip" aria-label="Auction progress">
            {[['Sold', stats.sold, 'var(--ok)'], ['Unsold', stats.unsold, 'var(--bad)'], ['Available', stats.available, 'var(--warn)'], ['Total', stats.total, 'var(--text)']].map(([l, v, c]) => (
              <div key={l} className="vp-stat"><b style={{ color: c }}>{v}</b><span>{l}</span></div>
            ))}
          </section>
        </>
      )}

      <main className="vp-main">
        <div className="vp-stage">
          {p ? (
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
                  <div className="vp-name">{p.name}</div>
                  {details.length > 0 && <div className="vp-sub">{details.join(', ')}</div>}
                </div>
                {renderBid()}
                {bidRows.length > 0 && (
                  <div>
                    <div className="vp-sec">Latest bids</div>
                    <div className="vp-hist">
                      {bidRows.map((b, i) => (
                        <div key={`${b.teamName}-${b.amount}-${i}`} className={`vp-hist-row${i === 0 ? ' top' : ''}`}><span>{b.teamName}</span><span>{formatCurrency(b.amount)}</span></div>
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
            <IdleStage event={event} sponsors={sponsors} last={history[0]} fullscreen={fullscreen} />
          )}
        </div>

        {!fullscreen && (
          <aside className="vp-side" aria-label="Teams and players">
            {renderTabs('vp-tabs')}
            {renderPanel()}
          </aside>
        )}
      </main>

      {fullscreen && sponsors.length > 0 && <SponsorBar sponsors={sponsors} />}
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