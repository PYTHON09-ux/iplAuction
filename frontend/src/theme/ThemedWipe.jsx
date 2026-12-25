import { createContext, useContext } from 'react';
import './wipe.css';

/* { logo, video } of the running auction */
export const WipeCtx = createContext({ logo: '', video: '' });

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
    <div className="wipe" aria-hidden="true">
      {[0, 1, 2, 3].map(n => <i key={n} style={{ '--n': n }} />)}
      {logo && <img className="wipe-logo" src={logo} alt="" />}
    </div>
  );
}
