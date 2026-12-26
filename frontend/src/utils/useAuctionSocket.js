import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { SOCKET_URL } from './api';

/**
 * Live updates for a page.   npm i socket.io-client
 *
 *   const connected = useAuctionSocket({ join: { viewer: token }, onEvent });
 *   join:  { viewer: 'EVENTTOKEN' } | { team: teamSessionToken } | { admin: adminJwt, eventId }   (null = stay offline)
 *   onEvent receives { type, ... } : bid, session, pause, sold, unsold, refresh
 *
 * Returns true while the socket is connected and accepted. Keep a slow poll as a safety net and make it
 * faster while this returns false. After every reconnect a { type: 'refresh', reason: 'reconnect' } event is
 * sent, so anything missed while offline is fetched again.
 */
export default function useAuctionSocket({ join, onEvent, enabled = true }) {
  const [connected, setConnected] = useState(false);
  const handler = useRef(onEvent);
  handler.current = onEvent;
  const joinKey = JSON.stringify(join || null);

  useEffect(() => {
    if (!enabled || !join) return undefined;
    let first = true;
    const socket = io(SOCKET_URL, { path: '/rt', transports: ['websocket', 'polling'], reconnection: true, reconnectionDelayMax: 5000 });
    socket.on('connect', () => {
      socket.emit('join', join, (ack) => {
        setConnected(!!ack?.ok);
        if (ack?.ok && !first) handler.current?.({ type: 'refresh', reason: 'reconnect' });
        first = false;
      });
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('auction', (ev) => handler.current?.(ev));
    return () => { socket.off(); socket.close(); setConnected(false); };
  }, [enabled, joinKey]); // eslint-disable-line

  return connected;
}
