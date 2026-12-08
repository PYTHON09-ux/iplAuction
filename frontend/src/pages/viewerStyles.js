/* Visual layer of the live auction viewer. Pure CSS, no behaviour.
   Used by ViewerPage.jsx:  import CSS from './viewerStyles.js';  */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,600;0,700;0,800;1,700;1,800&family=Inter:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@500;600;700;800&display=swap');
.vp,.vp *,.vp *::before,.vp *::after{box-sizing:border-box}

/* ═════════ design tokens ═════════ */
.vp{
  --disp:'Barlow Condensed','Noto Sans Devanagari','Nirmala UI','Mangal','Arial Narrow',sans-serif;
  --body:'Inter','Noto Sans Devanagari','Nirmala UI',system-ui,sans-serif;
  --r:20px;--r-sm:12px;--sab:env(safe-area-inset-bottom,0px);--sat:env(safe-area-inset-top,0px);
  --ease:cubic-bezier(.22,1,.36,1);--glass:blur(16px) saturate(1.35);
  --navy:#0b1b4d;--blue:#4f8cff;--orange:#ff8a2b;--gold:#ffc23d;
  --bg:#050918;--solid:#0e1736;--surface:rgba(20,31,70,.62);--surface2:rgba(255,255,255,.06);--card:rgba(255,255,255,.07);
  --line:rgba(255,255,255,.09);--line2:rgba(255,255,255,.22);
  --text:#eef2ff;--ink:#eef2ff;--muted:#9fadd2;--faint:#6d7ca6;
  --ok:#2dd4a0;--ok-bg:rgba(45,212,160,.14);--ok-line:rgba(45,212,160,.4);
  --bad:#ff6b81;--bad-bg:rgba(255,107,129,.14);--bad-line:rgba(255,107,129,.38);
  --warn:#ffc23d;--warn-bg:rgba(255,194,61,.14);--bid:#ffc23d;--rc:#ffc23d;
  --art1:#0c1538;--art2:#060b22;
  --shadow:0 20px 60px rgba(0,0,0,.5);--scrim:rgba(3,6,18,.8);
  color-scheme:dark;
}
.vp[data-theme=light]{
  --bg:#edf1f9;--solid:#ffffff;--surface:rgba(255,255,255,.84);--surface2:rgba(12,23,64,.05);--card:#ffffff;
  --line:rgba(12,23,64,.1);--line2:rgba(12,23,64,.24);
  --text:#0c1740;--ink:#0c1740;--muted:#4f6190;--faint:#8591b4;
  --ok:#0b9b6a;--ok-bg:rgba(11,155,106,.1);--ok-line:rgba(11,155,106,.35);
  --bad:#d12a45;--bad-bg:rgba(209,42,69,.08);--bad-line:rgba(209,42,69,.3);
  --warn:#b45309;--warn-bg:rgba(245,130,32,.14);--bid:#c2410c;
  --art1:#ffffff;--art2:#e8eefa;
  --shadow:0 18px 50px rgba(12,23,64,.16);--scrim:rgba(12,23,64,.55);
  color-scheme:light;
}
.vp{position:relative;height:100vh;height:100dvh;display:flex;flex-direction:column;overflow:hidden;background:var(--bg);color:var(--text);font-family:var(--body);font-size:14px;-webkit-font-smoothing:antialiased}
.vp::before{content:"";position:fixed;inset:0;z-index:0;pointer-events:none;background:radial-gradient(42% 36% at 80% 6%,rgba(79,140,255,.26),transparent 70%),radial-gradient(36% 32% at 6% 94%,rgba(255,138,43,.15),transparent 70%),radial-gradient(30% 30% at 55% 55%,rgba(130,90,255,.08),transparent 70%);animation:aurora 22s ease-in-out infinite alternate}
.vp[data-theme=light]::before{opacity:.5}
.vp button{font-family:inherit;color:inherit}
.vp :focus-visible{outline:2px solid var(--bid);outline-offset:2px}

/* ═════════ keyframes ═════════ */
@keyframes vpConfetti{to{transform:translateY(105vh) rotate(720deg);opacity:0}}
@keyframes vpPulse{50%{opacity:.35}}
@keyframes vpFade{from{opacity:0}to{opacity:1}}
@keyframes vpSheet{from{transform:translateY(100%)}to{transform:none}}
@keyframes vpPop{from{opacity:0;transform:scale(.94) translateY(12px)}to{opacity:1;transform:none}}
@keyframes vpSpin{to{transform:rotate(360deg)}}
@keyframes vpRise{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
@keyframes vpSlide{from{opacity:0;transform:translateX(-16px)}to{opacity:1;transform:none}}
@keyframes bidPop{0%{transform:scale(.88);opacity:.35;filter:blur(5px)}55%{transform:scale(1.07);opacity:1;filter:none}100%{transform:none}}
@keyframes sheen{0%,62%{transform:translateX(-130%)}100%{transform:translateX(130%)}}
@keyframes aurora{to{transform:scale(1.14) translate3d(2%,2%,0)}}
@keyframes ringSpin{to{rotate:360deg}}
@keyframes liveRing{0%{box-shadow:0 0 0 0 rgba(255,107,129,.5)}100%{box-shadow:0 0 0 12px rgba(255,107,129,0)}}
@keyframes drift{to{transform:translate3d(6%,10%,0) scale(1.15)}}
@keyframes stSweep{from{transform:translateX(0) skewX(-18deg)}to{transform:translateX(560%) skewX(-18deg)}}
@keyframes artLeft{from{transform:translateX(-105%)}to{transform:none}}
@keyframes rvUp{from{opacity:0;transform:translateY(26px)}to{opacity:1;transform:none}}
@keyframes rvMask{from{clip-path:inset(-45% 100% -45% 0);opacity:.2}to{clip-path:inset(-45% -6% -45% 0);opacity:1}}
@keyframes rvSlam{0%{opacity:0;transform:scale(1.5);filter:blur(10px)}60%{opacity:1;filter:blur(0)}100%{transform:none;filter:none;opacity:1}}
@keyframes rvSk8{from{opacity:0;transform:translateY(26px) skewX(-8deg)}to{opacity:1;transform:skewX(-8deg)}}
@keyframes rvSk10{from{opacity:0;transform:translateY(26px) skewX(-10deg)}to{opacity:1;transform:skewX(-10deg)}}
@keyframes lineGrow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes phRise{from{opacity:0;transform:translateY(7%) scale(.97)}to{opacity:1;transform:none}}
@keyframes phIn{from{opacity:0;transform:translateY(5%) scale(.96);filter:blur(6px)}to{opacity:1;transform:none;filter:none}}
@keyframes ovIn{from{opacity:0}to{opacity:1}}
@keyframes ovOut{to{opacity:0;transform:scale(1.02)}}
@keyframes barDown{from{width:100%}to{width:0}}
@keyframes lineFlow{to{background-position:200% 0}}
@keyframes priceFlow{to{background-position:200% 100%}}
@keyframes hatch{to{transform:translateX(26.5px)}}
@keyframes blobOrbit{0%{transform:translate(0,0) scale(1)}50%{transform:translate(24%,16%) scale(1.2)}100%{transform:translate(6%,-18%) scale(.95)}}
@keyframes edgeSway{from{transform:translateX(0)}to{transform:translateX(16px)}}
@keyframes titleGlow{0%,100%{filter:drop-shadow(0 6px 14px transparent)}50%{filter:drop-shadow(0 8px 28px color-mix(in srgb,var(--ac,#4f8cff) 60%,transparent))}}
@keyframes glowPulse{50%{opacity:.5}}
@keyframes fsbDrift{to{transform:translateX(4%)}}
@keyframes floaty{50%{transform:translateY(-6px)}}
@media (prefers-reduced-motion:reduce){.vp *,.vp::before,.ov *{animation-duration:.01ms!important;animation-iteration-count:1!important;animation-delay:0s!important;transition-duration:.01ms!important}}

/* generic reveal used by overlays and the idle screen */
.rv{animation:rvUp .7s var(--ease) both;animation-delay:var(--d,0s)}
.ov .rv{animation-delay:calc(var(--d,0s) + .5s)}
.vp-idle .rv{animation-delay:calc(var(--d,0s) + .6s)}

/* ═════════ top bar ═════════ */
.vp-head,.vp-hero,.vp-strip,.fs-top{position:relative;z-index:2}
.vp-head{display:flex;align-items:center;gap:14px;padding:calc(10px + var(--sat)) 20px 10px;background:color-mix(in srgb,var(--solid) 70%,transparent);backdrop-filter:var(--glass);-webkit-backdrop-filter:var(--glass);border-bottom:1px solid var(--line);flex-shrink:0}
.vp-brand{flex:1;min-width:0}
.vp-kicker{display:flex;align-items:center;gap:10px;font-weight:700;font-size:14px;letter-spacing:.01em}
.vp-kicker::before{content:"";width:4px;height:18px;border-radius:2px;background:linear-gradient(var(--gold),var(--orange))}
.vp-tools{display:flex;align-items:center;gap:8px}
.vp-live{display:inline-flex;align-items:center;gap:7px;padding:6px 13px;border-radius:99px;font-size:12px;font-weight:700;background:var(--bad-bg);color:var(--bad);border:1px solid var(--bad-line);animation:liveRing 1.8s ease-out infinite}
.vp-live.idle{background:var(--surface2);color:var(--muted);border-color:var(--line);animation:none}
.vp-dot{width:7px;height:7px;border-radius:50%;background:currentColor;animation:vpPulse 1.2s ease-in-out infinite}
.vp-clock{font-size:12px;color:var(--faint);font-variant-numeric:tabular-nums;min-width:62px;text-align:right}
.vp-ibtn{width:40px;height:40px;border-radius:12px;border:1px solid var(--line);background:var(--surface2);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;color:var(--muted);transition:color .2s,border-color .2s,background .2s,transform .2s var(--ease);-webkit-tap-highlight-color:transparent}
.vp-ibtn:hover{color:var(--text);border-color:var(--line2);background:var(--card);transform:translateY(-1px)}
.vp-ibtn:active{transform:scale(.94)}

/* ═════════ hero ═════════ */
.vp-hero{flex-shrink:0;margin:14px 20px 12px;border-radius:var(--r);overflow:hidden;display:flex;align-items:center;gap:clamp(16px,3vw,40px);padding:clamp(14px,2.4vh,26px) clamp(16px,3vw,40px);min-height:clamp(170px,27vh,320px);color:#fff;background:linear-gradient(125deg,#071033,#0f2a78 58%,#1a3fa8);border:1px solid rgba(255,255,255,.14);box-shadow:var(--shadow);animation:vpRise .7s var(--ease) both}
.vp-hero.compact{min-height:0;padding:10px 18px;gap:16px}
.vp-hero-bg{position:absolute;inset:0;background-size:cover;background-position:center;filter:blur(36px) saturate(1.3);opacity:.4;transform:scale(1.2)}
.vp-hero::before{content:"";position:absolute;right:-8%;top:-40%;width:46%;aspect-ratio:1;border-radius:50%;background:radial-gradient(closest-side,rgba(255,194,61,.32),transparent);animation:drift 9s ease-in-out infinite alternate;pointer-events:none}
.vp-hero::after{content:"";position:absolute;inset:0 -60px;background:repeating-linear-gradient(115deg,rgba(255,255,255,.04) 0 3px,transparent 3px 36px);animation:hatch 2.6s linear infinite;pointer-events:none}
.vp-hero-banner{position:relative;z-index:1;flex:0 1 54%;align-self:stretch;display:flex;align-items:center;justify-content:center;min-width:0}
.vp-hero.compact .vp-hero-banner{flex:0 0 auto;align-self:auto}
.vp-hero-text{position:relative;z-index:1;min-width:0;flex:1}
.vp-hero-name{font-family:var(--disp);font-weight:800;line-height:.95;font-size:clamp(2.4rem,6vw,6.2rem);text-shadow:0 4px 24px rgba(0,0,0,.4)}
.vp-hero.compact .vp-hero-name{font-size:clamp(1.5rem,2.8vw,2.6rem)}
.vp-hero-meta{margin-top:10px;color:rgba(255,255,255,.78);font-size:clamp(13px,1.4vw,19px)}
.vp-hero.compact .vp-hero-meta{margin-top:4px;font-size:13px}
.vp-logo{border-radius:14px;background:rgba(255,255,255,.12);display:flex;align-items:center;justify-content:center;color:var(--gold)}

/* ═════════ progress strip ═════════ */
.vp-strip{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding:0 20px 12px;flex-shrink:0;animation:vpRise .7s var(--ease) .1s both}
.vp-stat{position:relative;overflow:hidden;background:var(--surface);backdrop-filter:var(--glass);-webkit-backdrop-filter:var(--glass);border:1px solid var(--line);border-radius:var(--r-sm);padding:10px 16px 10px 18px;display:flex;align-items:baseline;justify-content:space-between;gap:8px;transition:transform .3s var(--ease),border-color .3s}
.vp-stat::before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--c,var(--line2))}
.vp-stat:nth-child(1){--c:var(--ok)}.vp-stat:nth-child(2){--c:var(--bad)}.vp-stat:nth-child(3){--c:var(--warn)}.vp-stat:nth-child(4){--c:var(--blue)}
.vp-stat:hover{transform:translateY(-2px);border-color:var(--line2)}
.vp-stat b{font-family:var(--disp);font-size:1.8rem;font-weight:700;line-height:1;font-variant-numeric:tabular-nums}
.vp-stat span{font-size:12px;color:var(--muted);font-weight:500}

/* ═════════ main stage ═════════ */
.vp-main{position:relative;z-index:1;flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:14px;padding:0 20px 14px}
.vp-stage{min-height:0;display:grid;grid-template-columns:minmax(0,4fr) minmax(0,7fr);gap:14px}
.vp-photo{position:relative;display:flex;align-items:flex-end;justify-content:center;overflow:hidden;min-height:0;border-radius:var(--r);border:1px solid var(--line);background:radial-gradient(72% 56% at 50% 100%,color-mix(in srgb,var(--rc) 46%,transparent),transparent 72%),linear-gradient(180deg,var(--surface),var(--solid));box-shadow:var(--shadow)}
.vp-photo::after{content:"";position:absolute;left:50%;bottom:-10%;width:84%;aspect-ratio:1;translate:-50% 0;border-radius:50%;border:1.5px dashed color-mix(in srgb,var(--rc) 55%,transparent);animation:ringSpin 48s linear infinite;pointer-events:none}
.vp-photo-bg{position:absolute;inset:0;background-size:cover;background-position:center;filter:blur(30px) saturate(.5);opacity:.22;transform:scale(1.15)}
.vp-photo img{position:relative;z-index:1;width:100%;height:100%;object-fit:contain;object-position:center bottom;filter:drop-shadow(0 16px 28px rgba(0,0,0,.4));animation:phIn .8s var(--ease) both}
.vp-photo-fb{position:relative;z-index:1;align-self:center;font-family:var(--disp);font-size:clamp(5rem,14vw,11rem);font-weight:800;opacity:.22}
.vp-badge{position:absolute;z-index:2;top:14px;left:14px;display:inline-flex;align-items:center;gap:7px;padding:7px 14px;border-radius:99px;font-size:12px;font-weight:700;backdrop-filter:blur(10px);animation:vpPop .35s var(--ease)}
.vp-badge.live{background:var(--bad-bg);color:var(--bad);border:1px solid var(--bad-line)}
.vp-badge.sold{background:var(--ok-bg);color:var(--ok);border:1px solid var(--ok-line)}
.vp-badge.unsold{background:var(--bad-bg);color:var(--bad);border:1px solid var(--bad-line)}
.vp-info{display:flex;flex-direction:column;gap:16px;padding:24px 26px;overflow-y:auto;min-height:0;border-radius:var(--r);border:1px solid var(--line);background:var(--surface);backdrop-filter:var(--glass);-webkit-backdrop-filter:var(--glass);box-shadow:var(--shadow);animation:vpRise .6s var(--ease) both}
.vp-info::-webkit-scrollbar,.vp-scroll::-webkit-scrollbar{width:4px}
.vp-info::-webkit-scrollbar-thumb,.vp-scroll::-webkit-scrollbar-thumb{background:var(--line2);border-radius:2px}
.vp-role{display:inline-block;align-self:flex-start;padding:5px 14px;border-radius:99px;font-size:12px;font-weight:700;border:1px solid currentColor}
.vp-name{font-family:var(--disp);font-size:clamp(2.6rem,5.2vw,5.6rem);font-weight:800;line-height:.95;margin-top:8px;overflow-wrap:anywhere}
.vp-sub{color:var(--muted);margin-top:8px;font-size:clamp(12px,1.2vw,15px)}
.vp-sec{font-size:12px;font-weight:700;color:var(--muted);margin-bottom:8px;display:flex;align-items:center;gap:10px}
.vp-sec::after{content:"";flex:1;height:1px;background:var(--line)}

/* bid card */
.vp-bid{position:relative;overflow:hidden;border-radius:var(--r);padding:20px 24px;border:1px solid color-mix(in srgb,var(--bid) 42%,var(--line));background:linear-gradient(135deg,color-mix(in srgb,var(--bid) 15%,transparent),var(--surface2));display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;transition:background .4s,border-color .4s}
.vp-bid::after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 35%,rgba(255,255,255,.1) 50%,transparent 65%);transform:translateX(-130%);animation:sheen 5.5s ease-in-out infinite;pointer-events:none}
.vp-bid.sold{background:linear-gradient(135deg,var(--ok-bg),var(--surface2));border-color:var(--ok-line)}
.vp-bid.unsold{background:linear-gradient(135deg,var(--bad-bg),var(--surface2));border-color:var(--bad-line)}
.vp-bid-label{font-size:clamp(13px,1.2vw,17px);color:var(--muted);margin-bottom:4px;font-weight:500}
.vp-bid-amt{font-family:var(--disp);font-size:clamp(3.2rem,6.4vw,7rem);font-weight:800;line-height:1;color:var(--bid);font-variant-numeric:tabular-nums;text-shadow:0 0 30px color-mix(in srgb,var(--bid) 40%,transparent);animation:bidPop .5s var(--ease)}
.vp-bid.sold .vp-bid-amt{color:var(--ok);text-shadow:0 0 30px color-mix(in srgb,var(--ok) 40%,transparent)}
.vp-bid.unsold .vp-bid-amt{color:var(--bad);text-shadow:none}
.vp-bidder{display:flex;align-items:center;gap:14px;min-width:0}
.vp-tlogo{width:clamp(46px,4.6vw,76px);height:clamp(46px,4.6vw,76px);border-radius:16px;overflow:hidden;display:flex;align-items:center;justify-content:center;font-family:var(--disp);font-weight:700;color:#fff;font-size:1.1rem;flex-shrink:0;box-shadow:0 6px 18px rgba(0,0,0,.3)}
.vp-tlogo img{width:100%;height:100%;object-fit:cover}
.vp-bidder b{display:block;font-family:var(--disp);font-size:clamp(1.6rem,3vw,3.2rem);font-weight:800;line-height:1.05;overflow-wrap:anywhere}
.vp-bidder small{display:block;color:var(--muted);font-size:clamp(12px,1.1vw,16px)}
.vp-hist{display:flex;flex-direction:column;gap:6px}
.vp-hist-row{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:10px 18px;border-radius:var(--r-sm);background:var(--surface2);border:1px solid var(--line);font-family:var(--disp);font-weight:700;font-size:clamp(1.3rem,2.4vw,2.5rem);line-height:1.1;color:var(--muted);animation:vpSlide .4s var(--ease) both}
.vp-hist-row span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vp-hist-row span:last-child{font-variant-numeric:tabular-nums}
.vp-hist-row.top{background:var(--ok-bg);border-color:var(--ok-line);color:var(--ok)}
.vp-numbers{display:grid;grid-template-columns:repeat(auto-fit,minmax(92px,1fr));gap:8px}
.vp-num{background:var(--surface2);border:1px solid var(--line);border-radius:var(--r-sm);padding:11px 13px;transition:transform .3s var(--ease),border-color .3s}
.vp-num:hover{transform:translateY(-2px);border-color:var(--line2)}
.vp-num b{display:block;font-family:var(--disp);font-size:1.9rem;font-weight:700;line-height:1;font-variant-numeric:tabular-nums}
.vp-num span{font-size:11px;color:var(--muted);font-weight:500}
.vp-announce{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 15px;border-radius:var(--r-sm);background:var(--warn-bg);border:1px solid var(--warn);color:var(--warn);font-weight:700}
.vp-announce small{display:block;font-weight:500;color:var(--muted)}
.vp-announce .n{font-family:var(--disp);font-size:2rem;line-height:1}
.vp-announce i{position:absolute;left:0;bottom:0;height:3px;background:var(--warn);transition:width .2s linear}

/* ═════════ side panel ═════════ */
.vp-side{display:flex;flex-direction:column;min-height:0;overflow:hidden;border-radius:var(--r);border:1px solid var(--line);background:var(--surface);backdrop-filter:var(--glass);-webkit-backdrop-filter:var(--glass);box-shadow:var(--shadow)}
.vp-tabs{display:flex;gap:4px;margin:10px;padding:4px;border-radius:13px;background:var(--surface2);flex-shrink:0}
.vp-tab{flex:1;height:34px;border:0;border-radius:10px;background:transparent;font-size:13px;font-weight:600;color:var(--muted);cursor:pointer;transition:background .25s,color .25s,box-shadow .25s}
.vp-tab:hover{color:var(--text)}
.vp-tab.on{background:var(--solid);color:var(--text);box-shadow:0 2px 10px rgba(0,0,0,.25),inset 0 -2px 0 var(--orange)}
.vp-scroll{flex:1;overflow-y:auto;min-height:0;animation:vpFade .3s ease}
.vp-teams{padding:2px 10px 10px;display:flex;flex-direction:column;gap:8px}
.vp-team{background:var(--surface2);border:1px solid var(--line);border-radius:var(--r-sm);padding:12px;transition:transform .3s var(--ease),border-color .3s,background .3s}
.vp-team:hover{transform:translateY(-2px);border-color:var(--line2);background:var(--card)}
.vp-team-top{display:flex;align-items:center;gap:10px}
.vp-team-top .vp-tlogo{width:34px;height:34px;border-radius:9px;font-size:.72rem}
.vp-team-name{font-weight:600;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vp-team-meta{font-size:11px;color:var(--muted)}
.vp-team-purse{margin-left:auto;font-family:var(--disp);font-size:1.2rem;font-weight:700;color:var(--ok)}
.vp-team-purse.low{color:var(--warn)}
.vp-track{height:5px;background:var(--line);border-radius:3px;margin:10px 0 9px;overflow:hidden}
.vp-track i{display:block;height:100%;border-radius:3px;transition:width .9s var(--ease)}
.vp-mini{display:flex;flex-wrap:wrap;gap:4px}
.vp-mini span{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:99px;background:var(--surface2);border:1px solid var(--line);font-size:11px}
.vp-mini em{font-style:normal;color:var(--faint)}
.vp-mini i{width:6px;height:6px;border-radius:50%}
.vp-row{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid var(--line);transition:background .2s}
.vp-row:hover{background:var(--surface2)}
.vp-row:last-child{border-bottom:0}
.vp-av{width:36px;height:36px;border-radius:50%;background:var(--surface2);overflow:hidden;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700}
.vp-av img{width:100%;height:100%;object-fit:cover}
.vp-row-main{flex:1;min-width:0}
.vp-row-main b{display:block;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vp-row-main small{font-size:11px;color:var(--muted)}
.vp-row-end{text-align:right;flex-shrink:0}
.vp-row-end b{display:block;font-size:12px;color:var(--ok)}
.vp-row-end small{font-size:11px;color:var(--muted)}
.vp-pill{padding:3px 10px;border-radius:99px;font-size:11px;font-weight:600;flex-shrink:0}
.vp-pill.sold{background:var(--ok-bg);color:var(--ok)}.vp-pill.unsold{background:var(--bad-bg);color:var(--bad)}.vp-pill.available{background:var(--warn-bg);color:var(--warn)}
.vp-empty{padding:34px 16px;text-align:center;color:var(--faint);font-size:13px}

/* ═════════ result card (normal viewing) ═════════ */
.vp-modal{position:absolute;inset:0;z-index:30;display:flex;padding:14px;background:var(--scrim);backdrop-filter:blur(6px);animation:vpFade .25s ease;overflow:auto;border-radius:var(--r)}
.vp-pop{position:relative;z-index:2;width:100%;max-width:460px;margin:auto;background:var(--solid);border:1px solid var(--line2);border-radius:24px;overflow:hidden;box-shadow:var(--shadow);animation:vpPop .4s var(--ease)}
.vp-pop-bar{height:5px}.vp-pop.sold .vp-pop-bar{background:linear-gradient(90deg,var(--ok),var(--gold))}.vp-pop.unsold .vp-pop-bar{background:var(--bad)}
.vp-pop-img{position:relative;height:clamp(110px,22vh,230px);display:flex;align-items:flex-end;justify-content:center;overflow:hidden;background:radial-gradient(70% 70% at 50% 100%,color-mix(in srgb,var(--ok) 28%,transparent),transparent 70%),var(--surface2)}
.vp-pop-img img{position:relative;height:100%;width:100%;object-fit:contain;object-position:bottom}
.vp-pop.unsold .vp-pop-img{filter:grayscale(.8);background:var(--surface2)}
.vp-pop-body{padding:16px 22px calc(20px + var(--sab));text-align:center}
.vp-verdict{display:inline-flex;align-items:center;gap:7px;padding:5px 14px;border-radius:99px;font-size:13px;font-weight:700;margin-bottom:10px}
.vp-pop.sold .vp-verdict{background:var(--ok-bg);color:var(--ok)}.vp-pop.unsold .vp-verdict{background:var(--bad-bg);color:var(--bad)}
.vp-pop h3{margin:0;font-family:var(--disp);font-size:2.3rem;font-weight:800;line-height:1}
.vp-pop-meta{color:var(--muted);font-size:13px;margin:5px 0 14px}
.vp-pop-price{font-family:var(--disp);font-size:3.4rem;font-weight:800;line-height:1;color:var(--ok);text-shadow:0 0 28px color-mix(in srgb,var(--ok) 40%,transparent)}
.vp-pop.unsold .vp-pop-price{font-size:2rem;color:var(--bad);text-shadow:none}
.vp-pop-by{display:flex;align-items:center;gap:12px;justify-content:center;margin:14px 0;padding:10px 14px;background:var(--surface2);border:1px solid var(--line);border-radius:14px;text-align:left}
.vp-pop-by .vp-tlogo{width:42px;height:42px;border-radius:11px}
.vp-cta{width:100%;min-height:50px;border-radius:14px;border:0;background:linear-gradient(120deg,var(--orange),var(--gold));color:#1a1000;font-size:15px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;margin-top:6px;box-shadow:0 10px 26px rgba(255,138,43,.3);transition:transform .2s var(--ease),filter .2s}
.vp-cta:hover{filter:brightness(1.06)}.vp-cta:active{transform:scale(.98)}

/* ═════════ mobile sheets, chat ═════════ */
.vp-backdrop{position:fixed;inset:0;z-index:5000;background:var(--scrim);backdrop-filter:blur(4px);animation:vpFade .2s}
.vp-sheet{position:fixed;left:0;right:0;bottom:0;z-index:5001;max-height:74vh;display:flex;flex-direction:column;background:var(--solid);border-radius:24px 24px 0 0;border-top:1px solid var(--line2);box-shadow:var(--shadow);animation:vpSheet .35s var(--ease);padding-bottom:var(--sab)}
.vp-handle{width:42px;height:4px;border-radius:2px;background:var(--line2);margin:10px auto 6px;flex-shrink:0}
.vp-fab{position:fixed;right:18px;bottom:calc(18px + var(--sab));z-index:4000;width:56px;height:56px;border-radius:50%;border:0;background:linear-gradient(135deg,var(--gold),var(--orange));color:#1a1000;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 12px 30px rgba(255,138,43,.4);transition:transform .25s var(--ease);-webkit-tap-highlight-color:transparent}
.vp-fab:active{transform:scale(.92)}
.vp-fab b{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:var(--bad);color:#fff;font-size:10px;display:flex;align-items:center;justify-content:center;border:2px solid var(--bg)}
.vp-teams-btn{display:none;position:fixed;right:18px;bottom:calc(88px + var(--sab));z-index:3999;align-items:center;gap:7px;padding:10px 18px;border-radius:99px;background:var(--solid);border:1px solid var(--line2);font-size:13px;font-weight:600;cursor:pointer;box-shadow:var(--shadow)}
.vp-chat{position:fixed;left:0;right:0;bottom:0;z-index:6000;height:72vh;display:flex;flex-direction:column;background:var(--solid);border-radius:24px 24px 0 0;border-top:1px solid var(--line2);box-shadow:var(--shadow);animation:vpSheet .32s var(--ease);padding-bottom:calc(8px + var(--sab))}
.vp-chat.closed{display:none}
.vp-chat-in{flex:1;display:flex;flex-direction:column;overflow:hidden}
.vp-foot{position:relative;z-index:1;text-align:center;padding:7px 8px calc(7px + var(--sab));font-size:11px;color:var(--faint);border-top:1px solid var(--line);background:color-mix(in srgb,var(--solid) 70%,transparent);backdrop-filter:var(--glass);flex-shrink:0}

/* banner keeps its own proportions */
.bn{display:block;flex:none;max-width:100%;aspect-ratio:var(--ar,2);width:min(var(--mw,100%),calc(var(--mh,120px) * var(--ar,2)))}
.bn img{display:block;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 10px 24px rgba(0,0,0,.35))}

/* ═════════ broadcast stage shared by the overlays and the idle screen ═════════ */
.art{position:absolute;inset:0;z-index:0;overflow:hidden;background:linear-gradient(160deg,var(--art1),var(--art2))}
.art i{display:block;position:absolute}
.art-hatch{left:-60px;right:-60px;top:0;bottom:0;background:repeating-linear-gradient(115deg,color-mix(in srgb,var(--ink) 4.5%,transparent) 0 2px,transparent 2px 26px);animation:hatch 1.9s linear infinite}
.art-l{left:0;top:0;bottom:0;clip-path:polygon(0 0,100% 0,84% 100%,0 100%);animation:artLeft 1s var(--ease) .45s both}
.art-l.e1{width:60%;background:var(--e1,var(--orange));animation:artLeft 1s var(--ease) .58s both,edgeSway 3.6s ease-in-out 1.7s infinite alternate}
.art-l.e2{width:58.2%;background:var(--gold);animation:artLeft 1s var(--ease) .52s both,edgeSway 3s ease-in-out 1.6s infinite alternate-reverse}
.art-l.main{width:56%;background:linear-gradient(160deg,var(--p1,#16358f),var(--p2,#0a1850))}
.art-l.main::after{content:"";position:absolute;inset:0 -60px;background:repeating-linear-gradient(115deg,rgba(255,255,255,.07) 0 2px,transparent 2px 22px);animation:hatch 1.9s linear infinite}
.art-blob{display:block;position:absolute;left:8%;top:18%;width:58%;height:64%;border-radius:50%;background:radial-gradient(closest-side,rgba(110,165,255,.5),transparent);animation:blobOrbit 8s ease-in-out infinite alternate}
.st{position:absolute;inset:0;z-index:1;overflow:hidden;pointer-events:none}
.st i{position:absolute;top:-10%;bottom:-10%;left:-52%;width:46%;transform:translateX(0) skewX(-18deg);animation:stSweep 1.15s cubic-bezier(.7,0,.25,1) both}
.st i:nth-child(1){background:var(--navy)}
.st i:nth-child(2){background:var(--blue);width:34%;animation-delay:.07s}
.st i:nth-child(3){background:var(--orange);width:26%;animation-delay:.14s}
.st i:nth-child(4){background:var(--gold);width:16%;animation-delay:.21s}
.dot{width:9px;height:9px;border-radius:50%;background:var(--orange);box-shadow:0 0 0 4px rgba(255,138,43,.22);animation:vpPulse 1.3s ease-in-out infinite;flex-shrink:0}

/* fullscreen backdrop */
.fsb{position:absolute;inset:0;z-index:0;overflow:hidden;pointer-events:none;background:linear-gradient(135deg,#040815,#0a1640 62%,#070f2c)}
.fsb-hatch{position:absolute;left:-60px;right:-60px;top:0;bottom:0;background:repeating-linear-gradient(115deg,rgba(255,255,255,.03) 0 2px,transparent 2px 26px);animation:hatch 2.2s linear infinite}
.fsb-a{position:absolute;left:-10%;top:0;bottom:0;width:50%;background:linear-gradient(160deg,rgba(79,140,255,.34),rgba(79,140,255,.03));clip-path:polygon(0 0,100% 0,82% 100%,0 100%);animation:fsbDrift 12s ease-in-out infinite alternate}
.fsb-glow{position:absolute;left:4%;top:25%;width:52%;height:75%;background:radial-gradient(closest-side,color-mix(in srgb,var(--ac) 38%,transparent),transparent);animation:glowPulse 6s ease-in-out infinite}
.vp.fs[data-theme=light] .fsb{background:linear-gradient(135deg,#f6f9fe,#e8eefa 60%,#dce6f6)}
.vp.fs[data-theme=light] .fsb-hatch{background:repeating-linear-gradient(115deg,rgba(12,23,64,.05) 0 2px,transparent 2px 26px)}
.vp.fs[data-theme=light] .fsb-a{background:linear-gradient(160deg,rgba(79,140,255,.16),rgba(79,140,255,.02))}

/* ═════════ cinematic overlays (always the dark broadcast look) ═════════ */
.ov{--ink:#fff;--muted:rgba(255,255,255,.72);--card:rgba(255,255,255,.08);--line:rgba(255,255,255,.16);--art1:#0c1538;--art2:#050a1f;position:absolute;inset:0;z-index:40;display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);color:#fff;overflow:hidden;background:#060b22;animation:ovIn .5s ease both,ovOut .6s ease calc(var(--dur,6s) - .6s) forwards}
.ov>*{position:relative;z-index:2}
.ov>.art{position:absolute;z-index:0}
.ov>.st{position:absolute;z-index:1}
.ov-photo{display:flex;align-items:flex-end;justify-content:center;min-height:0}
.ov-photo img{width:100%;height:100%;object-fit:contain;object-position:center bottom;filter:drop-shadow(0 22px 36px rgba(0,0,0,.55));animation:phRise 1s var(--ease) .8s both;transform-origin:center bottom}
.ov-photo .vp-photo-bg{display:none}
.ov-photo .vp-photo-fb{font-size:clamp(7rem,18vw,16rem);opacity:.35;color:#fff}
.ov-halo{position:absolute!important;z-index:1!important;left:50%;bottom:4%;width:min(92%,72vh);aspect-ratio:1;transform:translateX(-50%);border-radius:50%;background:radial-gradient(circle,rgba(160,195,255,.5),transparent 62%);opacity:.7}
.ov-photo>img,.ov-photo>.vp-photo-fb{position:relative;z-index:2}
.ov-body{display:flex;flex-direction:column;justify-content:center;gap:clamp(10px,2vh,22px);padding:clamp(24px,4vw,76px);min-width:0}
.ov-kick{display:flex;align-items:center;gap:10px;font-size:clamp(14px,1.5vw,22px);font-weight:700;color:#fff}
.ov-role{display:inline-block;padding:5px 18px;border-radius:6px;font-size:clamp(12px,1.2vw,17px);font-weight:800;background:linear-gradient(120deg,var(--gold),var(--orange));color:#1a1000;transform:skewX(-10deg)}
.ov-name{font-family:var(--disp);font-style:italic;font-weight:800;line-height:.92;color:#fff;font-size:clamp(3.2rem,8.2vw,9.6rem);text-shadow:0 6px 30px rgba(0,0,0,.4);animation:rvMask 1s var(--ease) 1s both}
.ov-name.sm{font-size:clamp(2.2rem,5vw,5.6rem);animation-delay:1.3s}
.ov-line{display:block;height:5px;width:min(260px,45%);border-radius:3px;background:linear-gradient(90deg,var(--orange),var(--gold),var(--orange));background-size:200% 100%;transform-origin:left;animation:lineGrow .9s var(--ease) .95s both,lineFlow 2.4s linear infinite}
.ov-sub{font-size:clamp(14px,1.7vw,24px);color:var(--muted);font-weight:500}
.ov-nums{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:12px}
.ov-num{padding:clamp(10px,1.6vh,18px) 16px;border-radius:14px;background:rgba(255,255,255,.08);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.16);border-left:5px solid var(--gold)}
.ov-num:nth-child(1){border-left-color:#cbd5e1}.ov-num:nth-child(2){border-left-color:#60a5fa}.ov-num:nth-child(3){border-left-color:#fb7185}.ov-num:nth-child(4){border-left-color:var(--gold)}.ov-num:nth-child(5){border-left-color:#fb923c}.ov-num:nth-child(6){border-left-color:#a78bfa}
.ov-num b{display:block;font-family:var(--disp);font-style:italic;font-weight:800;line-height:1;font-size:clamp(2rem,4.2vw,4.6rem);font-variant-numeric:tabular-nums;color:#fff!important}
.ov-num span{font-size:clamp(12px,1.2vw,17px);color:var(--muted);font-weight:600}
.ov-base{display:inline-flex;align-items:baseline;gap:12px;align-self:flex-start;padding:8px 22px;border-radius:8px;background:linear-gradient(120deg,var(--orange),var(--gold));color:#1a1000;box-shadow:0 12px 28px rgba(255,138,43,.35);animation:rvSk8 .8s var(--ease) both;animation-delay:calc(var(--d,0s) + .5s)}
.ov-base span{font-size:clamp(13px,1.3vw,18px);font-weight:700}
.ov-base b{font-family:var(--disp);font-style:italic;font-size:clamp(1.8rem,3.4vw,3.8rem);font-weight:800}
.ov-ring{position:absolute!important;z-index:5!important;top:clamp(14px,3vh,34px);right:clamp(14px,3vw,40px);display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 14px;border-radius:18px;background:rgba(8,14,40,.66);backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,.18);box-shadow:0 14px 34px rgba(0,0,0,.4);font-size:clamp(11px,1.1vw,15px);font-weight:700;color:rgba(255,255,255,.8)}
.ov-ring-box{position:relative;width:clamp(70px,8vw,112px);height:clamp(70px,8vw,112px)}
.ov-ring svg{width:100%;height:100%;transform:rotate(-90deg)}
.ov-ring circle{fill:none;stroke-width:7}
.ov-ring .bg{stroke:rgba(255,255,255,.14)}
.ov-ring .fg{stroke:var(--gold);stroke-linecap:round;transition:stroke-dashoffset .2s linear;filter:drop-shadow(0 0 6px rgba(255,194,61,.6))}
.ov-ring-n{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:var(--disp);font-style:italic;font-weight:800;font-size:clamp(1.9rem,3.4vw,3.4rem);color:#fff}
.ov-bar{position:absolute!important;left:0;right:0;bottom:0;height:6px;background:rgba(255,255,255,.12);z-index:5!important}
.ov-bar i{display:block;height:100%;background:linear-gradient(90deg,var(--blue),var(--orange),var(--gold));animation:barDown 6s linear forwards}
.res-title{font-family:var(--disp);font-style:italic;font-weight:800;line-height:.88;letter-spacing:.01em;font-size:clamp(4.6rem,12vw,13rem);background:linear-gradient(180deg,#fff 25%,#ffd98a);-webkit-background-clip:text;background-clip:text;color:transparent;animation:rvSlam .8s var(--ease) .9s both,titleGlow 3.2s ease-in-out 2s infinite}
.ov-res.unsold .res-title{background:linear-gradient(180deg,#fff 25%,#ff9aa8);-webkit-background-clip:text;background-clip:text}
.res-to{font-size:clamp(14px,1.6vw,22px);color:var(--muted);font-weight:600}
.res-team{display:flex;align-items:center;gap:clamp(14px,2vw,30px);align-self:flex-start;max-width:100%;padding:clamp(10px,1.6vh,18px) clamp(16px,2.4vw,34px) clamp(10px,1.6vh,18px) clamp(10px,1.6vh,18px);border-radius:18px;background:linear-gradient(120deg,color-mix(in srgb,var(--ac) 80%,#050b22),color-mix(in srgb,var(--ac) 42%,#050b22));color:#fff;box-shadow:0 18px 44px color-mix(in srgb,var(--ac) 42%,transparent);border-left:8px solid var(--gold)}
.res-team .vp-tlogo{width:clamp(60px,7.5vw,120px);height:clamp(60px,7.5vw,120px);border-radius:16px;font-size:1.6rem;border:2px solid rgba(255,255,255,.5)}
.res-team span{font-family:var(--disp);font-style:italic;font-weight:800;line-height:1;font-size:clamp(2.2rem,5.6vw,6.4rem);min-width:0;overflow-wrap:anywhere}
.res-lbl{font-size:clamp(12px,1.2vw,17px);color:var(--muted);font-weight:700;margin-bottom:-6px}
.res-price{font-family:var(--disp);font-style:italic;font-weight:800;line-height:1;font-size:clamp(3.4rem,8.6vw,9.6rem);color:var(--gold);display:inline-block;align-self:flex-start;padding-bottom:12px;text-shadow:0 0 36px rgba(255,194,61,.4);background:linear-gradient(90deg,var(--gold),#fff1b8,var(--gold)) 0 100%/200% 6px repeat-x;animation:rvUp .8s var(--ease) both,priceFlow 2.2s linear infinite;animation-delay:calc(var(--d,0s) + .5s),0s}
.ov-res.unsold .res-price{color:#ff8a9c;font-size:clamp(2.4rem,5vw,6rem);text-shadow:none;background-image:linear-gradient(90deg,#d12a45,#ff9aa8,#d12a45)}
.res-sub{font-size:clamp(14px,1.6vw,24px);color:var(--muted);font-weight:600}

/* ═════════ first view: sponsors, league slide, last result ═════════ */
.vp-idle{position:relative;grid-column:1/-1;display:grid;grid-template-columns:1fr;overflow:hidden;border-radius:var(--r);border:1px solid var(--line);min-height:0;background:linear-gradient(160deg,var(--art1),var(--art2));color:var(--ink);box-shadow:var(--shadow);animation:vpFade .5s ease both}
.vp-idle.split{grid-template-columns:minmax(0,5fr) minmax(0,6fr)}
.vp-idle>*{position:relative;z-index:2}
.vp-idle>.art{position:absolute;z-index:0}
.vp-idle.split .art-l.main{width:45.5%;clip-path:polygon(0 0,100% 0,90% 100%,0 100%)}
.vp-idle.split .art-l.e2{width:47.2%;clip-path:polygon(0 0,100% 0,90% 100%,0 100%)}
.vp-idle.split .art-l.e1{width:48.8%;clip-path:polygon(0 0,100% 0,90% 100%,0 100%)}
.idle-pill{position:absolute!important;top:18px;right:20px;z-index:4!important;display:inline-flex;align-items:center;gap:9px;padding:7px 16px;border-radius:99px;font-size:clamp(12px,1.2vw,16px);font-weight:700;background:rgba(8,14,40,.78);color:#fff;backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.18);box-shadow:0 10px 24px rgba(0,0,0,.3)}
.deck{position:relative;display:flex;align-items:center;justify-content:center;text-align:center;padding:clamp(48px,7vh,80px) clamp(16px,3vw,40px) clamp(16px,3vh,40px);min-height:0;overflow:hidden}
.deck>.st{z-index:1}
.deck-in{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:clamp(10px,2vh,24px);width:100%;max-height:100%}
.lg-name{font-family:var(--disp);font-style:italic;font-weight:800;line-height:.95;color:var(--ink);font-size:clamp(2.4rem,6vw,6.4rem)}
.lg-meta{color:var(--muted);font-size:clamp(13px,1.4vw,20px);font-weight:500}
.lg-h{display:flex;align-items:center;gap:14px;width:100%;max-width:900px;font-size:clamp(12px,1.25vw,17px);font-weight:700;color:var(--ink)}
.lg-h::before,.lg-h::after{content:"";flex:1;height:2px;background:linear-gradient(90deg,transparent,var(--orange),var(--gold),var(--orange),transparent);background-size:200% 100%;animation:lineFlow 3s linear infinite}
.lg-row{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;max-width:1000px}
.mini{position:relative;overflow:hidden;width:clamp(110px,12vw,170px);display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px;border-radius:14px;background:var(--card);border:1px solid var(--line);border-top:3px solid var(--orange);box-shadow:0 10px 24px rgba(0,0,0,.14)}
.mini .lg{width:100%;height:clamp(34px,6.5vh,64px);display:flex;align-items:center;justify-content:center}
.mini img{max-width:100%;max-height:100%;object-fit:contain}
.mini span{font-size:clamp(11px,1vw,14px);font-weight:600;color:var(--ink);text-align:center;overflow-wrap:anywhere}
.mono{display:flex;align-items:center;justify-content:center;width:100%;height:100%;border-radius:12px;background:linear-gradient(135deg,var(--navy),var(--blue));color:#fff;font-family:var(--disp);font-style:italic;font-weight:800;font-size:1.6rem}
.sp-tier{padding:6px 20px;border-radius:6px;font-size:clamp(12px,1.3vw,18px);font-weight:700;color:#1a1000;background:linear-gradient(120deg,var(--gold),var(--orange));animation:rvSk10 .8s var(--ease) both;animation-delay:calc(var(--d,0s) + .6s)}
.sp-card{position:relative;overflow:hidden;background:var(--card);border-radius:20px;border:1px solid var(--line);border-top:6px solid var(--orange);box-shadow:0 26px 64px rgba(0,0,0,.25);padding:clamp(18px,4vh,48px) clamp(24px,4vw,64px);max-width:92%;min-width:clamp(220px,32vw,520px);display:flex;align-items:center;justify-content:center}
.sp-card img{display:block;max-height:clamp(70px,24vh,260px);max-width:100%;object-fit:contain}
.sp-card .mono{width:clamp(110px,16vh,200px);height:clamp(110px,16vh,200px);border-radius:20px;font-size:clamp(3rem,7vh,6rem)}
.sp-nm{font-family:var(--disp);font-style:italic;font-weight:800;line-height:1;color:var(--ink);font-size:clamp(2.2rem,5vw,5.4rem);overflow-wrap:anywhere}
.deck-dots{display:flex;gap:7px;align-items:center;font-size:12px;font-weight:700;color:var(--muted)}
.deck-dots i{width:7px;height:7px;border-radius:50%;background:var(--line2);transition:width .3s var(--ease)}
.deck-dots i.on{width:24px;border-radius:4px;background:linear-gradient(90deg,var(--orange),var(--gold))}
.idle-wait{display:flex;flex-direction:column;align-items:center;gap:12px}
.idle-wait-t{font-family:var(--disp);font-style:italic;font-weight:800;font-size:clamp(2rem,4vw,4rem);color:var(--ink)}
.vp-wait-ic{width:68px;height:68px;border-radius:50%;background:var(--card);border:1px solid var(--line);display:flex;align-items:center;justify-content:center;color:var(--blue);box-shadow:0 10px 24px rgba(0,0,0,.2);animation:floaty 3s ease-in-out infinite}

/* last result (left of the idle screen) */
.rs-panel{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:clamp(8px,1.6vh,16px);padding:clamp(48px,7vh,76px) clamp(40px,8vw,120px) clamp(16px,3vh,36px) clamp(18px,3vw,44px);color:#fff;min-height:0;overflow:hidden}
.rs-kick{font-size:clamp(12px,1.2vw,16px);font-weight:700;color:rgba(255,255,255,.88);display:flex;align-items:center;gap:8px}
.rs-photo{flex:1;min-height:0;width:100%;display:flex;align-items:flex-end;justify-content:center}
.rs-photo img{max-width:100%;max-height:100%;object-fit:contain;filter:drop-shadow(0 16px 28px rgba(0,0,0,.55))}
.rs-photo .mono{width:clamp(90px,16vh,170px);height:clamp(90px,16vh,170px);font-size:3rem;background:rgba(255,255,255,.14)}
.rs-name{font-family:var(--disp);font-style:italic;font-weight:800;line-height:.95;font-size:clamp(2rem,4.4vw,4.8rem);overflow-wrap:anywhere}
.rs-badge{padding:4px 18px;border-radius:6px;font-weight:800;font-size:clamp(13px,1.4vw,20px);letter-spacing:.06em;animation:rvSk10 .8s var(--ease) both;animation-delay:calc(var(--d,0s) + .6s)}
.rs-badge.sold{background:var(--gold);color:#1a1200}.rs-badge.unsold{background:#ef4444;color:#fff}
.rs-team{display:flex;align-items:center;gap:12px;min-width:0}
.rs-team .vp-tlogo{width:clamp(40px,5vw,72px);height:clamp(40px,5vw,72px);border-radius:14px;border:2px solid rgba(255,255,255,.5)}
.rs-team b{font-family:var(--disp);font-style:italic;font-weight:800;line-height:1;font-size:clamp(1.4rem,2.8vw,3rem);overflow-wrap:anywhere}
.rs-price{font-family:var(--disp);font-style:italic;font-weight:800;line-height:1;color:var(--gold);font-size:clamp(2.4rem,5.2vw,5.6rem);text-shadow:0 0 30px rgba(255,194,61,.35)}
.rs-sub{color:rgba(255,255,255,.8);font-size:clamp(13px,1.3vw,18px)}

/* paused */
.ps-icon{display:flex;gap:10px;height:clamp(40px,7vh,72px)}
.ps-icon i{display:block;width:clamp(14px,2.4vh,26px);height:100%;border-radius:5px;background:var(--gold);animation:glowPulse 1.6s ease-in-out infinite}
.ps-title{font-family:var(--disp);font-style:italic;font-weight:800;line-height:1.1;font-size:clamp(2.6rem,6.4vw,7rem);padding-block:.04em}
.ps-line{display:block;height:5px;width:min(220px,50%);border-radius:3px;background:linear-gradient(90deg,var(--orange),var(--gold))}
.ps-player{margin-top:6px;padding:12px 16px;border-radius:14px;background:rgba(255,255,255,.1);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.2);max-width:100%}
.ps-player small{display:block;color:rgba(255,255,255,.75);font-size:clamp(11px,1.1vw,15px);margin-bottom:2px}
.ps-player b{display:block;font-family:var(--disp);font-style:italic;font-weight:800;font-size:clamp(1.5rem,2.8vw,3rem);line-height:1.25;overflow-wrap:anywhere}
.ps-player span{color:var(--gold);font-weight:700;font-size:clamp(13px,1.4vw,19px)}

/* ═════════ fullscreen ═════════ */
.fs-top{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:calc(14px + var(--sat)) 24px 12px;flex-shrink:0}
.fs-brand{display:flex;align-items:center;gap:16px;min-width:0}
.fs-name{font-family:var(--disp);font-style:italic;font-weight:800;line-height:1;font-size:clamp(1.6rem,3vw,3rem);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fs-sub{font-size:clamp(12px,1.1vw,15px);color:var(--muted);margin-top:3px}
.vp.fs .vp-main{grid-template-columns:1fr;padding:6px 24px 16px}
.vp.fs .vp-stage{grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:16px}
.vp.fs .vp-info{padding:clamp(20px,2.6vw,44px);gap:clamp(12px,2vh,22px)}
.vp.fs .vp-name{font-size:clamp(3rem,6.6vw,8rem)}
.vp.fs .vp-sub{font-size:clamp(14px,1.5vw,22px)}
.vp.fs .vp-bid{padding:clamp(14px,2.4vh,28px) clamp(18px,2.4vw,36px)}
.vp.fs .vp-bid-amt{font-size:clamp(3.6rem,8vw,9.6rem)}
.vp.fs .vp-bidder b{font-size:clamp(2rem,4.2vw,5rem)}
.vp.fs .vp-hist-row{font-size:clamp(1.5rem,2.9vw,3.4rem);padding:clamp(8px,1.4vh,14px) 22px}
.vp.fs .vp-num b{font-size:clamp(2rem,3.4vw,4rem)}
.vp.fs .vp-num span{font-size:clamp(11px,1.1vw,15px)}

/* ═════════ typography safety (Marathi / Devanagari) ═════════ */
.vp-name,.vp-hero-name,.vp-bid-amt,.vp-bidder b,.vp-hist-row,.vp-stat b,.vp-team-purse{font-style:italic}
.vp-name,.ov-name,.rs-name,.lg-name,.sp-nm,.vp-hero-name,.fs-name,.vp-pop h3,.vp-bidder b,.rs-team b,.res-team span,.vp-team-name{line-height:1.14;padding-block:.05em}
.vp-hist-row span:first-child{padding-block:.1em}
.dv{font-style:normal!important;line-height:1.4!important;font-weight:700}

/* ═════════ responsive ═════════ */
@media (max-width:1100px){
  .vp-main{grid-template-columns:minmax(0,1fr) 300px}
  .vp-stage{grid-template-columns:1fr;grid-template-rows:minmax(170px,36%) 1fr}
}
@media (max-width:860px){
  .vp{height:auto;min-height:100vh;min-height:100dvh;overflow:visible}
  .vp-head{padding:calc(8px + var(--sat)) 12px 8px;position:sticky;top:0;z-index:20}
  .vp-clock,.vp-hide-m{display:none}
  .vp-hero{flex-direction:column;text-align:center;margin:10px 12px 8px;min-height:0;gap:10px;padding:16px}
  .vp-hero-banner{flex:none;width:100%}
  .vp-hero-name{font-size:clamp(1.9rem,9vw,3rem)}
  .vp-hero.compact{flex-direction:row;text-align:left;padding:8px 12px;gap:12px}
  .vp-hero.compact .vp-hero-banner{width:auto}
  .vp-hero.compact .vp-hero-name{font-size:1.3rem}
  .vp-hero.compact .vp-hero-meta{display:none}
  .vp-strip{grid-template-columns:repeat(4,1fr);padding:0 12px 8px;gap:6px}
  .vp-stat{flex-direction:column;align-items:flex-start;gap:2px;padding:8px 10px 8px 12px}
  .vp-stat b{font-size:1.4rem}
  .vp-main{display:block;flex:none;padding:0 12px 104px}
  .vp-stage{display:flex;flex-direction:column;gap:10px}
  .vp-photo{flex:none;height:38vh;min-height:230px;max-height:380px}
  .vp-info{overflow:visible;padding:18px;gap:14px}
  .vp-name{font-size:clamp(2.2rem,11vw,3.4rem)}
  .vp-bid{padding:14px 16px}
  .vp-bid-amt{font-size:clamp(3rem,16vw,4.6rem)}
  .vp-bidder b{font-size:1.7rem}
  .vp-hist-row{font-size:1.35rem;padding:9px 14px}
  .vp-side{display:none}
  .vp-idle{min-height:62vh}
  .vp-idle.split{grid-template-columns:1fr}
  .vp-idle .art-l{display:none}
  .rs-panel{padding:48px 18px 18px;background:linear-gradient(160deg,var(--p1,#16358f),var(--p2,#0a1850));max-height:46vh}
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
  .vp.fs{height:100dvh;overflow:hidden}
  .vp.fs .vp-main{display:grid;flex:1;padding:0 12px 10px}
  .vp.fs .vp-stage{display:grid;grid-template-columns:1fr;grid-template-rows:34% 1fr}
  .vp.fs .vp-photo{height:auto;min-height:0;max-height:none}
  .vp.fs .vp-info{overflow-y:auto}
  .fs-top{padding:calc(10px + var(--sat)) 14px 8px}
}
@media (max-width:520px){
  .vp-hero-meta{font-size:12px}
  .vp-stat span{font-size:11px}
  .vp-live{padding:5px 10px}
}
`;

export default CSS;