import { useEffect, useRef } from 'react';
import useAuctionSocket from './useAuctionSocket';

/**
 * Live updates for the public viewer page.
 *  - a new bid / undo / pause is applied to the screen straight away (no request at all)
 *  - anything bigger (a new player, sold, unsold, team or player edits, a reconnect) calls refetch() once,
 *    a moment later, so a burst of events causes one request. refetch is your existing fetchData, so the
 *    player intro, the sold and unsold screens and everything else it does keep working exactly as before.
 * Returns true while the socket is connected: poll slowly (20 s) then, quickly (3 s) when it returns false.
 */
export default function useViewerLive({ token, dataRef, setData, refetch }) {
  const timer = useRef(null);
  const refetchRef = useRef(refetch);
  refetchRef.current = refetch;
  useEffect(() => () => clearTimeout(timer.current), []);

  const refetchSoon = () => { clearTimeout(timer.current); timer.current = setTimeout(() => refetchRef.current?.(), 150); };

  const onEvent = (ev) => {
    if (ev.type !== 'bid' && ev.type !== 'pause') return refetchSoon();
    const s = dataRef.current?.currentSession;
    if (!s || String(s._id) !== ev.sessionId) return refetchSoon();      // not the player on screen: load the new state
    setData(cur => {
      const c = cur?.currentSession;
      if (!c || String(c._id) !== ev.sessionId) return cur;
      if (ev.type === 'pause') return { ...cur, currentSession: { ...c, status: ev.status } };
      const keep = c.currentBidTeam && ev.currentBidTeam && String(c.currentBidTeam._id) === ev.currentBidTeam._id ? c.currentBidTeam : {};
      return {
        ...cur,
        currentSession: {
          ...c,
          status: ev.status || c.status,
          currentBid: ev.currentBid,
          currentBidTeam: ev.currentBidTeam ? { ...keep, ...ev.currentBidTeam } : null,
          currentBidTeamName: ev.currentBidTeam ? ev.currentBidTeam.name : null,
          bids: ev.recentBids || c.bids,            // the latest five are all the page shows
          bidsCount: ev.bidsCount,                  // the real total (recentBids is only the last five)
        },
      };
    });
    return undefined;
  };

  return useAuctionSocket({ join: token ? { viewer: token } : null, onEvent });
}
