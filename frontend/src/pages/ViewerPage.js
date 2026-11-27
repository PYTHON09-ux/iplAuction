import { useEffect, useState, useRef, useCallback } from 'react';
import { api, formatCurrency, ROLE_COLORS, sponsorImg } from '../utils/api';
import { ANNOUNCE_SECONDS } from '../utils/announce';
import ChatPanel from '../components/ChatPanel.jsx';

/* ───────────────────────── helpers ───────────────────────── */

function spawnConfetti(container) {
  const colors = ['#ffb020', '#22c55e', '#38bdf8', '#f97316', '#ef4444', '#a78bfa', '#ffffff'];
  for (let i = 0; i < 110; i++) {
    const el = document.createElement('div');
    const size = 5 + Math.random() * 9;
    const rect = Math.random() > 0.5;
    const dur = 1.8 + Math.random() * 1.4;
    const delay = Math.random() * 0.7;
    el.style.cssText = `position:absolute;top:-20px;left:${Math.random() * 100}%;width:${rect ? size : size * 0.45}px;height:${rect ? size * 0.4 : size}px;background:${colors[i % colors.length]};border-radius:${rect ? 2 : 50}%;animation:vpConfetti ${dur}s ${delay}s ease-in forwards;pointer-events:none;z-index:10;`;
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
  s.matches > 0 && { label: 'Matches', val: s.matches, color: 'var(--muted)' },
  s.runs > 0 && { label: 'Runs', val: s.runs, color: '#38bdf8' },
  s.wickets > 0 && { label: 'Wickets', val: s.wickets, color: '#ef4444' },
  s.average > 0 && { label: 'Average', val: s.average, color: '#eab308' },
  s.strikeRate > 0 && { label: 'Strike rate', val: s.strikeRate, color: '#f97316' },
  s.economy > 0 && { label: 'Economy', val: s.economy, color: '#a78bfa' },
].filter(Boolean);

/* ───────────────────────── styles ───────────────────────── */

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap');
.vp,.vp *,.vp *::before,.vp *::after{box-sizing:border-box}
.vp{
  --disp:'Barlow Condensed','Arial Narrow',sans-serif;--body:'Inter',system-ui,sans-serif;
  --r:14px;--r-sm:9px;--sab:env(safe-area-inset-bottom,0px);--sat:env(safe-area-inset-top,0px);
  --bg:#0c111b;--surface:#131a28;--surface2:#1a2335;--line:rgba(255,255,255,.08);--line2:rgba(255,255,255,.16);
  --text:#e9eef8;--muted:#93a1bd;--faint:#5d6b88;
  --ok:#2ecc71;--ok-bg:rgba(46,204,113,.12);--ok-line:rgba(46,204,113,.35);
  --bad:#f0584f;--bad-bg:rgba(240,88,79,.12);--bad-line:rgba(240,88,79,.32);
  --warn:#f5a623;--warn-bg:rgba(245,166,35,.13);--bid:#ffb020;
  --shadow:0 10px 40px rgba(0,0,0,.45);--scrim:rgba(4,7,12,.78);
  color-scheme:dark;
}
.vp[data-theme=light]{
  --bg:#eef1f6;--surface:#ffffff;--surface2:#f3f5f9;--line:rgba(15,23,42,.09);--line2:rgba(15,23,42,.2);
  --text:#101828;--muted:#52607a;--faint:#8793ab;
  --ok:#14a35a;--ok-bg:rgba(20,163,90,.1);--ok-line:rgba(20,163,90,.35);
  --bad:#d6423a;--bad-bg:rgba(214,66,58,.09);--bad-line:rgba(214,66,58,.3);
  --warn:#b7791f;--warn-bg:rgba(245,166,35,.15);--bid:#c77700;
  --shadow:0 10px 36px rgba(16,24,40,.14);--scrim:rgba(16,24,40,.55);
  color-scheme:light;
}
.vp{height:100vh;height:100dvh;display:flex;flex-direction:column;overflow:hidden;background:var(--bg);color:var(--text);font-family:var(--body);-webkit-font-smoothing:antialiased;font-size:14px}
.vp button{font-family:inherit;color:inherit}
.vp :focus-visible{outline:2px solid var(--bid);outline-offset:2px}
@keyframes vpConfetti{to{transform:translateY(105vh) rotate(720deg);opacity:0}}
@keyframes vpPulse{50%{opacity:.35;transform:scale(.75)}}
@keyframes vpFade{from{opacity:0}to{opacity:1}}
@keyframes vpSheet{from{transform:translateY(100%)}to{transform:none}}
@keyframes vpPop{from{opacity:0;transform:scale(.94) translateY(10px)}to{opacity:1;transform:none}}
@keyframes vpSpin{to{transform:rotate(360deg)}}
@keyframes vpBump{0%{transform:scale(1)}40%{transform:scale(1.06)}100%{transform:scale(1)}}
@media (prefers-reduced-motion:reduce){.vp *{animation-duration:.01ms!important;animation-iteration-count:1!important}}

/* header */
.vp-head{display:flex;align-items:center;gap:14px;padding:calc(10px + var(--sat)) 18px 10px;background:var(--surface);border-bottom:1px solid var(--line);flex-shrink:0}
.vp-brand{display:flex;align-items:center;gap:12px;min-width:0;flex:1}
.vp-logo{width:38px;height:38px;border-radius:10px;object-fit:cover;border:1px solid var(--line);background:var(--surface2);display:flex;align-items:center;justify-content:center;color:var(--bid);flex-shrink:0}
.vp-title{font-family:var(--disp);font-size:1.45rem;font-weight:700;line-height:1;letter-spacing:.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vp-season{font-size:12px;color:var(--muted);margin-top:3px}
.vp-tools{display:flex;align-items:center;gap:8px}
.vp-live{display:inline-flex;align-items:center;gap:7px;padding:6px 12px;border-radius:99px;font-size:12px;font-weight:600;background:var(--bad-bg);color:var(--bad);border:1px solid var(--bad-line)}
.vp-live.idle{background:var(--surface2);color:var(--muted);border-color:var(--line)}
.vp-dot{width:7px;height:7px;border-radius:50%;background:currentColor;animation:vpPulse 1.2s ease-in-out infinite}
.vp-clock{font-size:12px;color:var(--faint);font-variant-numeric:tabular-nums;min-width:62px;text-align:right}
.vp-ibtn{width:38px;height:38px;border-radius:10px;border:1px solid var(--line);background:var(--surface2);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;color:var(--muted);transition:color .15s,border-color .15s;-webkit-tap-highlight-color:transparent}
.vp-ibtn:hover{color:var(--text);border-color:var(--line2)}

/* stats */
.vp-strip{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;padding:12px 18px;flex-shrink:0}
.vp-stat{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-sm);padding:9px 14px;display:flex;align-items:baseline;justify-content:space-between;gap:8px}
.vp-stat b{font-family:var(--disp);font-size:1.7rem;font-weight:700;line-height:1;font-variant-numeric:tabular-nums}
.vp-stat span{font-size:12px;color:var(--muted)}

/* layout */
.vp-main{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:12px;padding:0 18px 12px}
.vp-stage{min-height:0;display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:12px}
.vp-card{background:var(--surface);border:1px solid var(--line);border-radius:var(--r);min-height:0;overflow:hidden}

/* photo */
.vp-photo{position:relative;display:flex;align-items:flex-end;justify-content:center}
.vp-photo-bg{position:absolute;inset:0;background-size:cover;background-position:center;filter:blur(30px) saturate(.5);opacity:.28;transform:scale(1.15)}
.vp-photo img{position:relative;width:100%;height:100%;object-fit:contain;object-position:center bottom}
.vp-photo-fb{position:relative;align-self:center;font-family:var(--disp);font-size:clamp(5rem,14vw,11rem);font-weight:800;opacity:.18}
.vp-badge{position:absolute;top:14px;left:14px;display:inline-flex;align-items:center;gap:7px;padding:6px 12px;border-radius:99px;font-size:12px;font-weight:700;backdrop-filter:blur(8px);animation:vpPop .3s ease}
.vp-badge.live{background:var(--bad-bg);color:var(--bad);border:1px solid var(--bad-line)}
.vp-badge.sold{background:var(--ok-bg);color:var(--ok);border:1px solid var(--ok-line)}
.vp-badge.unsold{background:var(--bad-bg);color:var(--bad);border:1px solid var(--bad-line)}

/* info */
.vp-info{display:flex;flex-direction:column;padding:22px 24px;gap:16px;overflow-y:auto}
.vp-role{align-self:flex-start;padding:4px 12px;border-radius:99px;font-size:12px;font-weight:600}
.vp-name{font-family:var(--disp);font-size:clamp(2.2rem,4.6vw,4.4rem);font-weight:800;line-height:.95;letter-spacing:.005em;margin-top:8px}
.vp-sub{color:var(--muted);margin-top:8px;font-size:clamp(12px,1.2vw,15px)}
.vp-bid{border-radius:var(--r);padding:16px 18px;border:1px solid var(--line);background:var(--surface2);display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
.vp-bid.sold{background:var(--ok-bg);border-color:var(--ok-line)}
.vp-bid.unsold{background:var(--bad-bg);border-color:var(--bad-line)}
.vp-bid-label{font-size:12px;color:var(--muted);margin-bottom:4px}
.vp-bid-amt{font-family:var(--disp);font-size:clamp(2.6rem,5.4vw,5rem);font-weight:800;line-height:1;color:var(--bid);font-variant-numeric:tabular-nums;animation:vpBump .35s ease}
.vp-bid.sold .vp-bid-amt{color:var(--ok)}
.vp-bid.unsold .vp-bid-amt{color:var(--bad)}
.vp-bidder{display:flex;align-items:center;gap:10px}
.vp-tlogo{width:42px;height:42px;border-radius:10px;overflow:hidden;display:flex;align-items:center;justify-content:center;font-family:var(--disp);font-weight:700;color:#fff;font-size:.95rem;flex-shrink:0}
.vp-tlogo img{width:100%;height:100%;object-fit:cover}
.vp-bidder b{display:block;font-size:15px}
.vp-bidder small{color:var(--muted);font-size:12px}
.vp-chips{display:flex;flex-wrap:wrap;gap:6px}
.vp-chip{padding:5px 11px;border-radius:8px;font-size:12px;background:var(--surface2);border:1px solid var(--line);color:var(--muted)}
.vp-chip.top{background:var(--ok-bg);border-color:var(--ok-line);color:var(--ok);font-weight:600}
.vp-numbers{display:grid;grid-template-columns:repeat(auto-fit,minmax(88px,1fr));gap:8px}
.vp-num{background:var(--surface2);border:1px solid var(--line);border-radius:var(--r-sm);padding:10px 12px}
.vp-num b{display:block;font-family:var(--disp);font-size:1.7rem;font-weight:700;line-height:1;font-variant-numeric:tabular-nums}
.vp-num span{font-size:11px;color:var(--muted)}
.vp-sec{font-size:12px;font-weight:600;color:var(--muted);margin-bottom:8px}

/* waiting */
.vp-wait{grid-column:1/-1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:40px 24px;gap:8px}
.vp-wait-ic{width:68px;height:68px;border-radius:50%;background:var(--surface2);border:1px solid var(--line);display:flex;align-items:center;justify-content:center;color:var(--faint);margin-bottom:10px}
.vp-wait h2{font-family:var(--disp);font-size:2rem;font-weight:700}
.vp-wait p{color:var(--muted);max-width:340px}
.vp-last{margin-top:18px;padding:12px 20px;background:var(--surface2);border:1px solid var(--line);border-radius:var(--r-sm)}
.vp-last small{color:var(--muted);display:block;margin-bottom:3px}

/* side panel */
.vp-side{display:flex;flex-direction:column}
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
.vp-pill.sold{background:var(--ok-bg);color:var(--ok)}
.vp-pill.unsold{background:var(--bad-bg);color:var(--bad)}
.vp-pill.available{background:var(--warn-bg);color:var(--warn)}
.vp-empty{padding:30px 0;text-align:center;color:var(--faint);font-size:13px}

/* popups */
.vp-modal{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;background:var(--scrim);animation:vpFade .2s ease;overflow:hidden}
.vp-pop{position:relative;z-index:2;width:100%;max-width:460px;background:var(--surface);border:1px solid var(--line2);border-radius:22px;overflow:hidden;box-shadow:var(--shadow);animation:vpPop .3s cubic-bezier(.22,1,.36,1)}
.vp-pop-bar{height:4px}
.vp-pop.sold .vp-pop-bar{background:var(--ok)}.vp-pop.unsold .vp-pop-bar{background:var(--bad)}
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
.vp-cta{width:100%;min-height:48px;border-radius:12px;border:1px solid var(--line2);background:var(--surface2);font-size:15px;font-weight:600;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;margin-top:6px}
.vp-cta:hover{border-color:var(--text)}

/* mobile sheets + chat */
.vp-backdrop{position:fixed;inset:0;z-index:5000;background:var(--scrim);animation:vpFade .2s}
.vp-sheet{position:fixed;left:0;right:0;bottom:0;z-index:5001;max-height:74vh;display:flex;flex-direction:column;background:var(--surface);border-radius:20px 20px 0 0;border-top:1px solid var(--line2);animation:vpSheet .3s cubic-bezier(.22,1,.36,1);padding-bottom:var(--sab)}
.vp-handle{width:40px;height:4px;border-radius:2px;background:var(--line2);margin:10px auto 6px;flex-shrink:0}
.vp-fab{position:fixed;right:20px;bottom:calc(20px + var(--sab));z-index:4000;width:52px;height:52px;border-radius:50%;border:0;background:var(--bid);color:#1a1200;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:var(--shadow);-webkit-tap-highlight-color:transparent}
.vp-fab b{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;padding:0 4px;border-radius:9px;background:var(--bad);color:#fff;font-size:10px;display:flex;align-items:center;justify-content:center;border:2px solid var(--bg)}
.vp-teams-btn{display:none;position:fixed;right:20px;bottom:calc(84px + var(--sab));z-index:3999;align-items:center;gap:7px;padding:9px 16px;border-radius:99px;background:var(--surface);border:1px solid var(--line2);font-size:13px;font-weight:600;cursor:pointer;box-shadow:var(--shadow)}
.vp-chat{position:fixed;left:0;right:0;bottom:0;z-index:6000;height:72vh;display:flex;flex-direction:column;background:var(--surface);border-radius:20px 20px 0 0;border-top:1px solid var(--line2);box-shadow:var(--shadow);animation:vpSheet .28s cubic-bezier(.22,1,.36,1);padding-bottom:calc(8px + var(--sab))}
.vp-chat.closed{display:none}
.vp-chat-in{flex:1;display:flex;flex-direction:column;overflow:hidden}
.vp-foot{text-align:center;padding:6px 8px calc(6px + var(--sab));font-size:11px;color:var(--faint);border-top:1px solid var(--line);background:var(--surface);flex-shrink:0}

/* fullscreen stage */
.vp.fs .vp-main{grid-template-columns:1fr;padding:12px}
.vp.fs .vp-stage{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
.vp.fs .vp-info{padding:clamp(20px,3vw,48px)}
.vp.fs .vp-name{font-size:clamp(3rem,7vw,8rem)}
.vp.fs .vp-bid-amt{font-size:clamp(3.4rem,8vw,9rem)}
.vp.fs .vp-sub{font-size:clamp(14px,1.6vw,22px)}
.vp.fs .vp-fs-exit{position:fixed;top:calc(12px + var(--sat));right:12px;z-index:100}

/* bigger right-hand bidding area */
.vp-stage{grid-template-columns:minmax(0,4fr) minmax(0,7fr)}
.vp-name{font-size:clamp(2.8rem,5.6vw,6rem)}
.vp-bid{padding:20px 24px}
.vp-bid-label{font-size:clamp(13px,1.2vw,17px)}
.vp-bid-amt{font-size:clamp(3.4rem,6.8vw,7.4rem)}
.vp-bidder{gap:14px}
.vp-bidder .vp-tlogo{width:clamp(50px,5vw,80px);height:clamp(50px,5vw,80px);border-radius:14px;font-size:1.2rem}
.vp-bidder b{font-family:var(--disp);font-size:clamp(1.6rem,3.2vw,3.2rem);font-weight:800;line-height:1.05}
.vp-bidder small{font-size:clamp(12px,1.1vw,16px)}
.vp-hist{display:flex;flex-direction:column;gap:6px}
.vp-hist-row{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:10px 18px;border-radius:var(--r-sm);background:var(--surface2);border:1px solid var(--line);font-family:var(--disp);font-weight:700;font-size:clamp(1.3rem,2.5vw,2.5rem);line-height:1.1;color:var(--muted)}
.vp-hist-row span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vp-hist-row span:last-child{font-variant-numeric:tabular-nums}
.vp-hist-row.top{background:var(--ok-bg);border-color:var(--ok-line);color:var(--ok);animation:vpBump .35s ease}
.vp.fs .vp-stage{grid-template-columns:minmax(0,4fr) minmax(0,7fr)}
.vp.fs .vp-hist-row{font-size:clamp(1.7rem,3.2vw,3.6rem);padding:12px 22px}
.vp.fs .vp-bidder b{font-size:clamp(2rem,4.4vw,5rem)}

/* cinematic mode (pop-out + fullscreen only) */
@keyframes vpRise{from{opacity:0;transform:translateY(46px)}to{opacity:1;transform:none}}
@keyframes vpSlideIn{from{opacity:0;transform:translateX(-7%) scale(1.06)}to{opacity:1;transform:none}}
@keyframes vpWipeOut{from{clip-path:inset(0 0 0 0)}to{clip-path:inset(0 0 0 100%)}}
@keyframes vpStamp{0%{opacity:0;transform:scale(2.6) rotate(-9deg)}60%{opacity:1;transform:scale(.94) rotate(-4deg)}100%{transform:scale(1) rotate(-4deg)}}
@keyframes vpBar{from{width:100%}to{width:0}}
.vp-cin{position:fixed;inset:0;z-index:9500;display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);overflow:hidden;background:var(--bg)}
.vp-intro{animation:vpWipeOut .75s cubic-bezier(.77,0,.18,1) calc(var(--dur,5s) - .8s) forwards}
.vp-intro-photo,.vp-res-photo{position:relative;display:flex;align-items:flex-end;justify-content:center;min-height:0;animation:vpSlideIn .8s cubic-bezier(.22,1,.36,1) both}
.vp-intro-photo img,.vp-res-photo img{position:relative;width:100%;height:100%;object-fit:contain;object-position:center bottom}
.vp-intro-body,.vp-res-body{display:flex;flex-direction:column;justify-content:center;gap:clamp(10px,2vh,22px);padding:clamp(24px,4vw,72px);min-width:0}
.vp-intro-body>*{animation:vpRise .7s cubic-bezier(.22,1,.36,1) both}
.vp-intro-body>:nth-child(1){animation-delay:.25s}.vp-intro-body>:nth-child(2){animation-delay:.4s}.vp-intro-body>:nth-child(3){animation-delay:.55s}.vp-intro-body>:nth-child(4){animation-delay:.7s}.vp-intro-body>:nth-child(5){animation-delay:.95s}.vp-intro-body>:nth-child(6){animation-delay:1.15s}
.vp-intro-next{font-size:clamp(14px,1.5vw,22px);color:var(--muted);font-weight:600}
.vp-intro-name,.vp-res-name{font-family:var(--disp);font-weight:800;line-height:.92;font-size:clamp(3.4rem,8.4vw,10rem)}
.vp-intro-sub{font-size:clamp(14px,1.7vw,24px);color:var(--muted)}
.vp-intro-nums{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:12px}
.vp-intro-nums .vp-num{padding:14px 16px}
.vp-intro-nums .vp-num b{font-size:clamp(2rem,4vw,4.4rem)}
.vp-intro-nums .vp-num span{font-size:clamp(12px,1.2vw,17px)}
.vp-intro-base{font-family:var(--disp);font-size:clamp(1.6rem,3vw,3.4rem);font-weight:700;color:var(--bid)}
.vp-res-stamp{align-self:flex-start;font-family:var(--disp);font-weight:800;line-height:1;font-size:clamp(4.5rem,12vw,13rem);letter-spacing:.02em;padding:0 .18em;border:.06em solid currentColor;border-radius:.12em;animation:vpStamp .6s cubic-bezier(.22,1,.36,1) .25s both;transform:rotate(-4deg)}
.vp-res.sold .vp-res-stamp{color:var(--ok)}.vp-res.unsold .vp-res-stamp{color:var(--bad)}
.vp-res-name{font-size:clamp(2.6rem,6vw,7rem);animation:vpRise .6s ease .6s both}
.vp-res-to{font-size:clamp(14px,1.6vw,22px);color:var(--muted);animation:vpRise .6s ease .8s both}
.vp-res-team{display:flex;align-items:center;gap:clamp(12px,2vw,28px);animation:vpRise .6s ease .9s both}
.vp-res-team .vp-tlogo{width:clamp(64px,8vw,130px);height:clamp(64px,8vw,130px);border-radius:20px;font-size:1.8rem}
.vp-res-team span{font-family:var(--disp);font-weight:800;line-height:1;font-size:clamp(2.4rem,6vw,7rem)}
.vp-res-price{font-family:var(--disp);font-weight:800;line-height:1;font-size:clamp(3.4rem,9vw,10rem);color:var(--ok);animation:vpRise .6s ease 1.1s both}
.vp-res-price.bad{color:var(--bad);font-size:clamp(2.4rem,5vw,6rem)}
.vp-res-sub{font-size:clamp(14px,1.6vw,24px);color:var(--muted);animation:vpRise .6s ease 1.2s both}
.vp-res.unsold .vp-res-photo{filter:grayscale(.85)}
.vp-res-bar{position:absolute;left:0;right:0;bottom:0;height:5px;background:var(--line)}
.vp-res-bar i{display:block;height:100%;background:var(--bid);animation:vpBar 7s linear forwards}
@media (max-width:860px){.vp-cin{grid-template-columns:1fr;grid-template-rows:38% 1fr}}

/* IPL-style colour patterns for cinematic screens */
@keyframes vpSweep{from{transform:translateX(-130%) skewX(-20deg)}to{transform:translateX(430%) skewX(-20deg)}}
@keyframes vpSlab{from{transform:translateX(70%) skewX(-14deg);opacity:0}to{transform:skewX(-14deg);opacity:1}}
@keyframes vpSpinSlow{to{transform:rotate(360deg)}}
@keyframes vpShine{0%,60%{transform:translateX(-120%) skewX(-20deg)}100%{transform:translateX(520%) skewX(-20deg)}}
.vp-cin{--c1:#1f4fd8;--c2:#081433;--s1:#ffc107;--s2:#ffffff;--text:#fff;--muted:rgba(255,255,255,.76);--surface2:rgba(255,255,255,.1);--line:rgba(255,255,255,.2);color:#fff;background:linear-gradient(125deg,var(--c2) 0%,color-mix(in srgb,var(--c1) 55%,var(--c2)) 100%)}
.vp-pattern{position:absolute;inset:0;z-index:0;pointer-events:none;background:repeating-linear-gradient(115deg,rgba(255,255,255,.06) 0 3px,transparent 3px 36px)}
.vp-slab{position:absolute;z-index:0;top:-10%;bottom:-10%;right:-9%;width:64%;transform:skewX(-14deg);background:linear-gradient(160deg,var(--c1),color-mix(in srgb,var(--c1) 38%,#000));box-shadow:-16px 0 0 var(--s1),-30px 0 0 rgba(255,255,255,.14);animation:vpSlab .9s cubic-bezier(.22,1,.36,1) .35s both;overflow:hidden}
.vp-slab::after{content:"";position:absolute;top:0;bottom:0;left:0;width:14%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.22),transparent);animation:vpShine 4.5s ease-in-out 1.6s infinite}
.vp-rays{position:absolute;z-index:0;left:-14%;top:50%;width:105vh;height:105vh;margin-top:-52vh;border-radius:50%;background:repeating-conic-gradient(rgba(255,255,255,.12) 0 5deg,transparent 5deg 15deg);-webkit-mask-image:radial-gradient(circle,#000 25%,transparent 68%);mask-image:radial-gradient(circle,#000 25%,transparent 68%);animation:vpSpinSlow 40s linear infinite}
.vp-intro-body,.vp-res-body{position:relative;z-index:1}
.vp-intro-photo,.vp-res-photo{z-index:1}
.vp-intro-photo .vp-photo-bg,.vp-res-photo .vp-photo-bg{display:none}
.vp-intro-photo img,.vp-res-photo img{filter:drop-shadow(0 18px 40px rgba(0,0,0,.55))}
.vp-sw-wrap{position:absolute;inset:0;z-index:6;pointer-events:none;overflow:hidden}
.vp-sw-wrap i{position:absolute;top:-10%;bottom:-10%;left:-45%;width:44%;transform:translateX(-130%) skewX(-20deg);animation:vpSweep 1.15s cubic-bezier(.65,0,.35,1) both}
.vp-sw-wrap i:nth-child(1){background:var(--s1);animation-delay:0s}
.vp-sw-wrap i:nth-child(2){background:var(--s2);animation-delay:.09s;width:30%}
.vp-sw-wrap i:nth-child(3){background:var(--c1);animation-delay:.18s;width:50%}
.vp-sw-wrap i:nth-child(4){background:var(--c2);animation-delay:.28s;width:56%}
.vp-res-bar{z-index:7}
.vp-res.sold .vp-res-stamp{color:var(--s1);text-shadow:0 6px 30px rgba(0,0,0,.35)}
.vp-res.unsold .vp-res-stamp{color:#fff;background:var(--c1)}
.vp-res.sold .vp-res-price{color:var(--s1)}
.vp-res.unsold .vp-res-price.bad{color:#fff}
.vp-res.unsold .vp-slab{filter:saturate(.7)}

/* hero banner, sponsors, announcement */
@keyframes vpShimmer{to{background-position:200% center}}
@keyframes vpFlash{0%,100%{opacity:1}50%{opacity:.55}}
@keyframes vpMarq{to{transform:translateX(-50%)}}
@keyframes vpKen{from{transform:scale(1)}to{transform:scale(1.07)}}
.vp-kicker{font-weight:700;font-size:15px}
.vp-hero{position:relative;flex-shrink:0;margin:12px 18px 10px;border-radius:var(--r);overflow:hidden;display:flex;align-items:center;gap:clamp(16px,3vw,40px);padding:clamp(14px,2.4vh,26px) clamp(16px,3vw,40px);min-height:clamp(170px,27vh,320px);background:linear-gradient(120deg,#081433,#1b2f78 60%,#2b1a6b);color:#fff;border:1px solid var(--line)}
.vp-hero.compact{min-height:0;padding:10px 18px;gap:16px}
.vp-hero-bg{position:absolute;inset:0;background-size:cover;background-position:center;filter:blur(36px) saturate(1.3);opacity:.45;transform:scale(1.2)}
.vp-hero::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(115deg,rgba(255,255,255,.05) 0 3px,transparent 3px 36px);pointer-events:none}
.vp-hero-banner{position:relative;z-index:1;flex:0 1 48%;align-self:stretch;display:flex;align-items:center;justify-content:center;min-width:0}
.vp-hero-banner img{max-width:100%;max-height:clamp(140px,25vh,290px);object-fit:contain;border-radius:12px;box-shadow:0 14px 40px rgba(0,0,0,.45)}
.vp-hero.compact .vp-hero-banner{flex:0 0 auto;align-self:auto}
.vp-hero.compact .vp-hero-banner img{max-height:68px;max-width:220px;border-radius:8px}
.vp-hero-text{position:relative;z-index:1;min-width:0;flex:1}
.vp-hero-name{font-family:var(--disp);font-weight:800;line-height:.95;font-size:clamp(2.4rem,6vw,6.2rem);text-shadow:0 4px 24px rgba(0,0,0,.4)}
.vp-hero.compact .vp-hero-name{font-size:clamp(1.5rem,2.8vw,2.6rem)}
.vp-hero-meta{margin-top:10px;color:rgba(255,255,255,.78);font-size:clamp(13px,1.4vw,19px)}
.vp-hero.compact .vp-hero-meta{margin-top:4px;font-size:13px}

.vp-ticker{display:flex;align-items:center;flex-shrink:0;height:56px;margin:0 18px 10px;border-radius:12px;overflow:hidden;background:linear-gradient(90deg,#0a1433,#21104a 50%,#0a1433);border:1px solid rgba(255,255,255,.12)}
.vp-ticker-label{flex-shrink:0;height:100%;display:flex;align-items:center;padding:0 30px 0 18px;font-family:var(--disp);font-size:1.15rem;font-weight:700;color:#1a1200;background:linear-gradient(135deg,#ffc107,#ff9800);clip-path:polygon(0 0,100% 0,calc(100% - 14px) 100%,0 100%)}
.vp-ticker-view{flex:1;min-width:0;overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 40px,#000 calc(100% - 40px),transparent);mask-image:linear-gradient(90deg,transparent,#000 40px,#000 calc(100% - 40px),transparent)}
.vp-marq{display:flex;align-items:center;width:max-content;animation:vpMarq 40s linear infinite}
.vp-spn{display:inline-flex;align-items:center;gap:12px;padding:0 0 0 26px;white-space:nowrap}
.vp-spn::after{content:"";width:8px;height:8px;margin-left:26px;background:#ffc107;transform:rotate(45deg);opacity:.85}
.vp-spn img{height:34px;max-width:120px;object-fit:contain;background:rgba(255,255,255,.95);border-radius:7px;padding:3px 8px}
.vp-spn-name,.vp-spot-name{background:linear-gradient(90deg,var(--g1),var(--g2),var(--g1));background-size:200% auto;-webkit-background-clip:text;background-clip:text;color:transparent;animation:vpShimmer 3.2s linear infinite;filter:drop-shadow(0 0 10px var(--gl))}
.vp-spn-name{font-family:var(--disp);font-size:1.55rem;font-weight:800;letter-spacing:.02em}
.t-Title{--g1:#ffc107;--g2:#fff6c8;--gl:rgba(255,193,7,.55)}
.t-Associate{--g1:#38d9f5;--g2:#e6fbff;--gl:rgba(56,217,245,.5)}
.t-Partner{--g1:#ff6fb5;--g2:#ffe3f1;--gl:rgba(255,111,181,.5)}
.vp-spn.t-Title .vp-spn-name{font-size:1.85rem;animation:vpShimmer 2.4s linear infinite,vpFlash 1.5s ease-in-out infinite}

.vp-dark{--text:#fff;--muted:rgba(255,255,255,.76);--surface2:rgba(255,255,255,.1);--line:rgba(255,255,255,.2);color:#fff}
.vp-idle{grid-column:1/-1;position:relative;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;background:linear-gradient(125deg,#081433,#1b2f78 70%,#2b1a6b);--c1:#1f4fd8;--s1:#ffc107}
.vp-idle .vp-slab{width:46%}
.vp-idle-in{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;gap:clamp(10px,2vh,22px);max-width:100%}
.vp-idle-brand{display:flex;flex-direction:column;align-items:center;gap:10px}
.vp-idle-brand img{max-height:22vh;max-width:70vw;object-fit:contain;border-radius:12px}
.vp-idle-kick{font-size:clamp(14px,1.5vw,20px);color:var(--muted);font-weight:600}
.vp-spot{display:flex;flex-direction:column;align-items:center;gap:12px;animation:vpPop .7s cubic-bezier(.22,1,.36,1) both;max-width:100%}
.vp-spot-tier{padding:4px 14px;border-radius:99px;font-size:clamp(12px,1.2vw,16px);font-weight:700;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.25)}
.vp-spot-logo{background:rgba(255,255,255,.96);border-radius:18px;padding:clamp(10px,2vh,22px) clamp(18px,3vw,44px);box-shadow:0 20px 60px rgba(0,0,0,.4);max-width:92%}
.vp-spot-logo img{display:block;max-height:clamp(60px,16vh,210px);max-width:100%;object-fit:contain}
.vp-spot-name{font-family:var(--disp);font-weight:800;line-height:1;font-size:clamp(2.6rem,7vw,7.5rem);animation:vpShimmer 3s linear infinite,vpFlash 1.8s ease-in-out infinite}
.vp-dots{display:flex;gap:8px}
.vp-spdot{width:9px;height:9px;border-radius:50%;border:0;padding:0;background:rgba(255,255,255,.3);cursor:pointer}
.vp-spdot.on{background:#ffc107;transform:scale(1.3)}

.vp-announce{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;border-radius:var(--r-sm);background:var(--warn-bg);border:1px solid var(--warn);color:var(--warn);font-weight:700}
.vp-announce small{display:block;font-weight:500;color:var(--muted)}
.vp-announce .n{font-family:var(--disp);font-size:2rem;line-height:1}
.vp-announce i{position:absolute;left:0;bottom:0;height:3px;background:var(--warn);transition:width .2s linear}

.vp-ring{position:absolute;z-index:8;top:clamp(14px,3vh,34px);right:clamp(14px,3vw,40px);display:flex;flex-direction:column;align-items:center;gap:4px;color:#fff;font-size:clamp(11px,1.1vw,15px);font-weight:600}
.vp-ring-box{position:relative;width:clamp(76px,9vw,120px);height:clamp(76px,9vw,120px)}
.vp-ring svg{width:100%;height:100%;transform:rotate(-90deg)}
.vp-ring circle{fill:none;stroke-width:7}
.vp-ring .bg{stroke:rgba(255,255,255,.22)}
.vp-ring .fg{stroke:#ffc107;stroke-linecap:round;transition:stroke-dashoffset .2s linear}
.vp-ring-n{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:var(--disp);font-weight:800;font-size:clamp(2rem,3.6vw,3.6rem)}
.vp-intro-photo img{animation:vpKen var(--dur,18s) ease-out both;transform-origin:center bottom}
@media (max-width:860px){
  .vp-hero{flex-direction:column;text-align:center;margin:8px 12px;min-height:0;gap:10px}
  .vp-hero-banner{flex:none;width:100%}
  .vp-hero-banner img{max-height:20vh}
  .vp-hero.compact{flex-direction:row;text-align:left;padding:8px 12px}
  .vp-hero.compact .vp-hero-banner{width:auto}
  .vp-hero.compact .vp-hero-banner img{max-height:48px;max-width:110px}
  .vp-ticker{margin:0 12px 8px;height:48px}
  .vp-spn-name{font-size:1.25rem}
}
@media (max-width:520px){.vp-ticker-label{display:none}}

/* popped-out window: tighter chrome */
.vp.popout .vp-strip{padding-top:10px}

@media (max-width:1100px){
  .vp-main{grid-template-columns:minmax(0,1fr) 300px}
  .vp-stage{grid-template-columns:1fr;grid-template-rows:minmax(180px,38%) 1fr}
}
@media (max-width:860px){
  .vp-main{grid-template-columns:1fr;padding:0 12px 10px}
  .vp-side{display:none}
  .vp-teams-btn{display:inline-flex}
  .vp-strip{padding:10px 12px;gap:6px;grid-template-columns:repeat(4,1fr)}
  .vp-stat{flex-direction:column;align-items:flex-start;gap:2px;padding:8px 10px}
  .vp-stat b{font-size:1.4rem}
  .vp-head{padding:calc(9px + var(--sat)) 12px 9px}
  .vp-clock,.vp-hide-m{display:none}
  .vp-stage{grid-template-rows:minmax(160px,34%) 1fr}
  .vp-info{padding:16px}
}
`;

function useInjectedStyles() {
  useEffect(() => {
    if (document.getElementById('vp-v6-styles')) return;
    const s = document.createElement('style');
    s.id = 'vp-v6-styles';
    s.textContent = CSS;
    document.head.appendChild(s);
  }, []);
}

/* ───────────────────────── popups ───────────────────────── */

function PlayerPhoto({ player, color }) {
  return (
    <>
      {player.imageUrl && <div className="vp-pop-img-bg vp-photo-bg" style={{ backgroundImage: `url(${player.imageUrl})` }} />}
      {player.imageUrl
        ? <img src={player.imageUrl} alt={player.name} />
        : <div className="vp-photo-fb" style={{ color }}>{initials(player.name)}</div>}
    </>
  );
}

const RESULT_MS = 7000;
/* Cinematic mode runs only in the pop-out window while fullscreen.
   Set to false to also run it in a normal tab when fullscreen. */
const CINEMA_NEEDS_POPOUT = true;

function Swoosh() {
  return <div className="vp-sw-wrap" aria-hidden="true"><i /><i /><i /><i /></div>;
}
const Backdrop = () => (
  <>
    <div className="vp-pattern" />
    <div className="vp-slab" />
    <div className="vp-rays" />
  </>
);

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

function IntroOverlay({ player, seconds, onDone }) {
  const left = useCountdown(seconds, onDone);
  const nums = statList(player.stats);
  const details = [player.battingStyle, player.bowlingStyle, player.nationality, player.age && `Age ${player.age}`].filter(Boolean);
  const C = 2 * Math.PI * 42;
  return (
    <div className="vp-cin vp-intro" style={{ '--c1': '#1f4fd8', '--c2': '#081433', '--dur': `${seconds}s` }}>
      <Backdrop />
      <div className="vp-intro-photo"><PlayerPhoto player={player} color="#ffc107" /></div>
      <div className="vp-intro-body">
        <div className="vp-intro-next">Next player on the block</div>
        <div><span className="vp-role" style={{ background: 'rgba(255,193,7,.2)', color: '#ffc107' }}>{player.role}</span></div>
        <div className="vp-intro-name">{player.name}</div>
        {details.length > 0 && <div className="vp-intro-sub">{details.join(', ')}</div>}
        {nums.length > 0 && (
          <div className="vp-intro-nums">
            {nums.map(n => <div key={n.label} className="vp-num"><b style={{ color: n.color }}><CountUp value={n.val} /></b><span>{n.label}</span></div>)}
          </div>
        )}
        {player.basePrice != null && <div className="vp-intro-base">Base price {formatCurrency(player.basePrice)}</div>}
      </div>
      <div className="vp-ring" aria-live="off">
        <div className="vp-ring-box">
          <svg viewBox="0 0 100 100"><circle className="bg" cx="50" cy="50" r="42" /><circle className="fg" cx="50" cy="50" r="42" strokeDasharray={C} strokeDashoffset={C * (1 - left / seconds)} /></svg>
          <div className="vp-ring-n">{Math.ceil(left)}</div>
        </div>
        <span>Bidding opens in</span>
      </div>
      <div className="vp-res-bar"><i style={{ animationDuration: `${seconds}s` }} /></div>
      <Swoosh />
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

const TIER_LABEL = { Title: 'Title sponsor', Associate: 'Associate sponsor', Partner: 'Partner' };

function SponsorChip({ s }) {
  const src = sponsorImg(s);
  return (
    <span className={`vp-spn t-${s.tier}`}>
      {src && <img src={src} alt="" />}
      <span className="vp-spn-name">{s.name}</span>
    </span>
  );
}

function SponsorTicker({ sponsors }) {
  let base = sponsors;
  while (base.length < 8) base = base.concat(sponsors);
  const items = [...base, ...base];
  return (
    <section className="vp-ticker" aria-label="Sponsors">
      <div className="vp-ticker-label">Our sponsors</div>
      <div className="vp-ticker-view">
        <div className="vp-marq" style={{ animationDuration: `${base.length * 4}s` }}>
          {items.map((s, i) => <SponsorChip key={i} s={s} />)}
        </div>
      </div>
    </section>
  );
}

/* shown between players: rotating sponsor spotlight (or a plain waiting message) */
function IdleStage({ event, sponsors, last, fullscreen }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (sponsors.length < 2) return;
    const id = setInterval(() => setI(x => (x + 1) % sponsors.length), 5500);
    return () => clearInterval(id);
  }, [sponsors.length]);
  const cur = sponsors.length ? sponsors[i % sponsors.length] : null;
  const src = cur ? sponsorImg(cur) : '';
  return (
    <div className="vp-card vp-idle vp-dark">
      <Backdrop />
      <div className="vp-idle-in">
        {fullscreen && (
          <div className="vp-idle-brand">
            {event.logo && <img src={event.logo} alt="" />}
            <div className="vp-hero-name">{event.name}</div>
          </div>
        )}
        <div className="vp-idle-kick">Next player coming up shortly</div>
        {cur ? (
          <>
            <div className={`vp-spot t-${cur.tier}`} key={cur._id}>
              <div className="vp-spot-tier">{TIER_LABEL[cur.tier] || 'Sponsor'}</div>
              {src && <div className="vp-spot-logo"><img src={src} alt={cur.name} /></div>}
              <div className="vp-spot-name">{cur.name}</div>
            </div>
            {sponsors.length > 1 && (
              <div className="vp-dots">
                {sponsors.map((s, k) => <button key={s._id} className={`vp-spdot${k === i ? ' on' : ''}`} onClick={() => setI(k)} aria-label={s.name} />)}
              </div>
            )}
          </>
        ) : (
          <>
            <div className="vp-wait-ic"><Icon name="clock" size={28} /></div>
            <h2 style={{ fontFamily: 'var(--disp)', fontSize: '2.2rem' }}>Waiting for the next player</h2>
          </>
        )}
        {last && (
          <div className="vp-last">
            <small>Last result</small>
            <b>{last.player?.name}</b>
            <div style={{ color: last.status === 'Sold' ? '#2ecc71' : '#ff7a72', fontWeight: 600, marginTop: 2 }}>
              {last.status === 'Sold'
                ? `${formatCurrency(last.currentBid)} to ${last.currentBidTeam?.name || last.currentBidTeam?.shortName}`
                : 'Unsold'}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ResultPopup({ popup, onDismiss, cinematic }) {
  const ref = useRef(null);
  const sold = popup.type === 'sold';
  const { player, price, team, teamName } = popup;
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;
  useEffect(() => { if (sold && ref.current) spawnConfetti(ref.current); }, [sold]);
  useEffect(() => {
    if (!cinematic) return;
    const t = setTimeout(() => dismissRef.current(), RESULT_MS);
    return () => clearTimeout(t);
  }, [cinematic, popup]);
  if (cinematic) {
    const c1 = sold ? (team?.color || '#1f4fd8') : '#8b1a1a';
    const c2 = `color-mix(in srgb, ${c1} 28%, #050810)`;
    return (
      <div className={`vp-cin vp-res ${sold ? 'sold' : 'unsold'}`} ref={ref} onClick={onDismiss}
        style={{ '--c1': c1, '--c2': c2, '--s1': sold ? '#ffc107' : '#ef4444', '--s2': sold ? '#ffffff' : '#9ca3af' }}>
        <Backdrop />
        <div className="vp-res-photo"><PlayerPhoto player={player} color={sold ? 'var(--ok)' : 'var(--bad)'} /></div>
        <div className="vp-res-body">
          <div className="vp-res-stamp">{sold ? 'SOLD' : 'UNSOLD'}</div>
          <div className="vp-res-name">{player.name}</div>
          {sold ? (
            <>
              <div className="vp-res-to">sold to</div>
              <div className="vp-res-team">
                <div className="vp-tlogo" style={{ background: team?.color || 'var(--surface2)' }}>
                  {team?.logo ? <img src={team.logo} alt="" /> : team?.shortName}
                </div>
                <span>{teamName}</span>
              </div>
              <div className="vp-res-price">{formatCurrency(price)}</div>
              {team?.remainingBudget != null && <div className="vp-res-sub">Purse left {formatCurrency(team.remainingBudget)}</div>}
            </>
          ) : (
            <>
              <div className="vp-res-sub">No team placed a bid</div>
              <div className="vp-res-price bad">{formatCurrency(player.basePrice)}</div>
              <div className="vp-res-sub">Base price</div>
            </>
          )}
        </div>
        <div className="vp-res-bar"><i /></div>
        <Swoosh />
      </div>
    );
  }
  return (
    <div className="vp-modal" ref={ref} onClick={onDismiss} role="dialog" aria-modal="true">
      <div className={`vp-pop ${sold ? 'sold' : 'unsold'}`} onClick={e => e.stopPropagation()}>
        <div className="vp-pop-bar" />
        <div className="vp-pop-img"><PlayerPhoto player={player} color={sold ? 'var(--ok)' : 'var(--bad)'} /></div>
        <div className="vp-pop-body">
          <div className="vp-verdict"><Icon name={sold ? 'check' : 'x'} size={14} />{sold ? 'Sold' : 'Unsold'}</div>
          <h3>{player.name}</h3>
          <div className="vp-pop-meta">
            {[player.role, player.age && `Age ${player.age}`, sold && player.battingStyle].filter(Boolean).join(', ')}
          </div>
          {sold ? (
            <>
              <div className="vp-bid-label">Final price</div>
              <div className="vp-pop-price">{formatCurrency(price)}</div>
              {teamName && (
                <div className="vp-pop-by">
                  <div className="vp-tlogo" style={{ background: team?.color || 'var(--surface2)' }}>
                    {team?.logo ? <img src={team.logo} alt="" /> : team?.shortName}
                  </div>
                  <div className="vp-bidder">
                    <div>
                      <small>Acquired by</small>
                      <b>{teamName}</b>
                      {team?.remainingBudget != null && <small>Purse left {formatCurrency(team.remainingBudget)}</small>}
                    </div>
                  </div>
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
            <div className="vp-tlogo" style={{ background: bt?.color || 'var(--surface)' }}>{bt?.logo ? <img src={bt.logo} alt="" /> : bt?.shortName}</div>
            <div>
              <small>{sold ? 'Acquired by' : 'Leading team'}</small>
              <b>{sess.currentBidTeamName}</b>
              <small>{sold && bt?.remainingBudget != null ? `Purse left ${formatCurrency(bt.remainingBudget)}` : `${sess.bids?.length ?? 0} bid${sess.bids?.length === 1 ? '' : 's'}`}</small>
            </div>
          </div>
        ) : <small style={{ color: 'var(--muted)' }}>Waiting for the first bid</small>}
      </div>
    );
  };

  const nums = statList(p?.stats);

  return (
    <div className={`vp${fullscreen ? ' fs' : ''}${isPopout ? ' popout' : ''}`} data-theme={theme} ref={rootRef}>
      {popup && <ResultPopup popup={popup} cinematic={cinematic} onDismiss={() => setPopup(null)} />}
      {intro && cinematic && !popup && <IntroOverlay key={intro._id} player={intro} seconds={ANNOUNCE_SECONDS} onDone={() => setIntro(null)} />}

      {fullscreen && <button className="vp-ibtn vp-fs-exit" onClick={toggleFullscreen} aria-label="Exit full screen"><Icon name="shrink" /></button>}

      {!fullscreen && (
        <>
          <header className="vp-head">
            <div className="vp-brand">
              <div className="vp-kicker">Live auction{event.season ? `, season ${event.season}` : ''}</div>
            </div>
          <div className="vp-tools">
            <div className={`vp-live${live && !paused ? '' : ' idle'}`}>
              {live && !paused && <span className="vp-dot" />}
              {paused ? 'Paused' : live ? 'Live' : 'Not live'}
            </div>
            <div className="vp-clock">{lastUpdated?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div>
            {installEvt && !isPopout && <button className="vp-ibtn vp-hide-m" onClick={install} title="Install as app" aria-label="Install as app"><Icon name="install" /></button>}
            {!isPopout && <button className="vp-ibtn vp-hide-m" onClick={popOut} title="Open in separate window" aria-label="Open in separate window"><Icon name="popout" /></button>}
            <button className="vp-ibtn" onClick={toggleFullscreen} title="Full screen" aria-label="Full screen"><Icon name="expand" /></button>
            <button className="vp-ibtn" onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} aria-label="Toggle theme">
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
            </button>
          </div>
          </header>

          <section className={`vp-hero${p ? ' compact' : ''}`}>
            {event.logo && <div className="vp-hero-bg" style={{ backgroundImage: `url(${event.logo})` }} />}
            <div className="vp-hero-banner">
              {event.logo ? <img src={event.logo} alt={event.name} /> : <div className="vp-logo" style={{ width: 72, height: 72 }}><Icon name="bat" size={34} /></div>}
            </div>
            <div className="vp-hero-text">
              <div className="vp-hero-name">{event.name}</div>
              {(event.season || event.description) && (
                <div className="vp-hero-meta">{[event.season && `Season ${event.season}`, event.description].filter(Boolean).join(', ')}</div>
              )}
            </div>
          </section>

          {sponsors.length > 0 && <SponsorTicker sponsors={sponsors} />}
        </>
      )}

      {!fullscreen && (
        <section className="vp-strip" aria-label="Auction progress">
          {[['Sold', stats.sold, 'var(--ok)'], ['Unsold', stats.unsold, 'var(--bad)'], ['Available', stats.available, 'var(--warn)'], ['Total', stats.total, 'var(--text)']].map(([l, v, c]) => (
            <div key={l} className="vp-stat"><b style={{ color: c }}>{v}</b><span>{l}</span></div>
          ))}
        </section>
      )}

      <main className="vp-main">
        <div className="vp-stage">
          {p ? (
            <>
              <div className="vp-card vp-photo" key={`ph-${p._id}`} style={{ background: `linear-gradient(160deg, ${roleColor}1f, transparent 70%)` }}>
                <PlayerPhoto player={p} color={roleColor} />
                {live && !paused && <div className="vp-badge live"><span className="vp-dot" />Bidding live</div>}
                {status === 'Sold' && <div className="vp-badge sold"><Icon name="check" size={14} />Sold</div>}
                {status === 'Unsold' && <div className="vp-badge unsold"><Icon name="x" size={14} />Unsold</div>}
              </div>
              <div className="vp-card vp-info" key={`in-${p._id}`}>
                {intro?._id === p._id && !cinematic && !popup && <AnnounceBanner seconds={ANNOUNCE_SECONDS} onDone={() => setIntro(null)} />}
                <div>
                  <div className="vp-role" style={{ background: `${roleColor}22`, color: roleColor }}>{p.role}</div>
                  <div className="vp-name">{p.name}</div>
                  {details.length > 0 && <div className="vp-sub">{details.join(', ')}</div>}
                </div>
                {renderBid()}
                {sess.bids?.length > 0 && (
                  <div>
                    <div className="vp-sec">Latest bids</div>
                    <div className="vp-hist">
                      {[...sess.bids].reverse().slice(0, 5).map((b, i) => (
                        <div key={`${b.teamName}-${b.amount}-${i}`} className={`vp-hist-row${i === 0 ? ' top' : ''}`}>
                          <span>{b.teamName}</span><span>{formatCurrency(b.amount)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {nums.length > 0 && (
                  <div>
                    <div className="vp-sec">Career record</div>
                    <div className="vp-numbers">
                      {nums.map(n => <div key={n.label} className="vp-num"><b style={{ color: n.color }}>{n.val}</b><span>{n.label}</span></div>)}
                    </div>
                  </div>
                )}
                {p.basePrice != null && sess.bids?.length === 0 && <div className="vp-sub" style={{ marginTop: 0 }}>Base price {formatCurrency(p.basePrice)}</div>}
              </div>
            </>
          ) : (
            <IdleStage event={event} sponsors={sponsors} last={history[0]} fullscreen={fullscreen} />
          )}
        </div>

        {!fullscreen && (
          <aside className="vp-card vp-side" aria-label="Teams and players">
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