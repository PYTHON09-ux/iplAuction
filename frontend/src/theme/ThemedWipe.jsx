import { createContext, useContext } from 'react';
import './wipe.css';

/* { logo, video } of the running auction */
export const WipeCtx = createContext({ logo: '', video: '' });

/* How long one transition lasts. This is the only number to change to make it faster or slower
   (2700 = 2.7 seconds, 1800 was the old speed). The screen is fully covered between 35% and 55% of it. */
export const WIPE_MS = 2700;

/* The viewer swaps the slide while the screen is covered: at 40% of the wipe. */
export const WIPE_SWAP_MS = Math.round(WIPE_MS * 0.4);
/* The new slide's parts start sliding in as the wipe leaves: 50% of the wipe after the swap. */
export const WIPE_REVEAL_S = `${((WIPE_MS * 0.5) / 1000).toFixed(2)}s`;
/* The same for the player reveal on the stage, a little after the swap. */
export const WIPE_STAGE_S = `${((WIPE_MS * 0.0667) / 1000).toFixed(2)}s`;

// Safari and iOS do not show WebM transparency, so they get the CSS transition
const alphaVideoOk = typeof navigator !== 'undefined' && !/^((?!chrome|android|crios).)*safari|iphone|ipad/i.test(navigator.userAgent);

export default function ThemedWipe() {
  const { logo, video } = useContext(WipeCtx);
  if (video && alphaVideoOk) {
    return (
      <div className="wipe" aria-hidden="true">
        <video className="wipe-video" src={video} autoPlay muted playsInline preload="auto" onEnded={e => { e.currentTarget.style.display = 'none'; }} />
      </div>
    );
  }
  return (
    <div className="wipe" aria-hidden="true" style={{ '--wipe-dur': `${WIPE_MS}ms` }}>
      {[0, 1, 2, 3].map(n => <i key={n} style={{ '--n': n }} />)}
      {logo && <img className="wipe-logo" src={logo} alt="" />}
    </div>
  );
}