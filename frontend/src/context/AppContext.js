import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { api } from '../utils/api';

const AppContext = createContext();
const ACTIVE_KEY = 'ca_active_event';

export function AppProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [players, setPlayers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [currentAuction, setCurrentAuction] = useState(null);
  const [stats, setStats] = useState(null);
  const [events, setEvents] = useState([]);
  const [activeEvent, setActiveEventState] = useState(null);
  const [eventRestoring, setEventRestoring] = useState(false);
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState({});
  const activeRef = useRef(null);               // the same value as activeEvent, readable inside callbacks

  // Verify token on mount
  useEffect(() => {
    const token = localStorage.getItem('ca_token');
    if (token) {
      api.me().then(a => setAdmin(a)).catch(() => localStorage.removeItem('ca_token')).finally(() => setAuthLoading(false));
    } else { setAuthLoading(false); }
  }, []);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => setToast(null), 3500);
  }, []);

  /* The one place where the selected auction changes.
     - everything that belongs to the previous auction is cleared, so no page shows old data while the new one loads
     - the choice is remembered, so a reload keeps the same auction
     - editing the selected auction (same id) just updates it, nothing is cleared */
  const selectEvent = useCallback((ev) => {
    const next = (typeof ev === 'function' ? ev(activeRef.current) : ev) || null;
    if ((activeRef.current?._id || null) !== (next?._id || null)) {
      setPlayers([]); setTeams([]); setStats(null); setCurrentAuction(null);
    }
    activeRef.current = next;
    setActiveEventState(next);
    try {
      if (next) localStorage.setItem(ACTIVE_KEY, next._id);
      else localStorage.removeItem(ACTIVE_KEY);
    } catch (e) { /* private mode: not remembered */ }
  }, []);

  const login = useCallback(async (username, password) => {
    const data = await api.login({ username, password });
    localStorage.setItem('ca_token', data.token);
    setAdmin(data.admin);
    return data;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('ca_token');
    setAdmin(null);
    selectEvent(null);
  }, [selectEvent]);

  const refreshPlayers = useCallback(async (params) => {
    const data = await api.getPlayers(params);
    setPlayers(data);
    return data;
  }, []);

  const refreshTeams = useCallback(async (params) => {
    const data = await api.getTeams(params);
    setTeams(data);
    return data;
  }, []);

  const refreshAuction = useCallback(async (params) => {
    const data = await api.getCurrentAuction(params);
    setCurrentAuction(data);
    return data;
  }, []);

  const refreshStats = useCallback(async (params) => {
    const data = await api.getAuctionStats(params);
    setStats(data);
    return data;
  }, []);

  // also keeps the selected auction up to date (name, logo, limits) and drops it if it was deleted
  const refreshEvents = useCallback(async () => {
    const data = await api.getEvents();
    setEvents(data);
    const cur = activeRef.current;
    if (cur) {
      const fresh = data.find(e => e._id === cur._id);
      if (!fresh) selectEvent(null);
      else if (fresh.updatedAt !== cur.updatedAt) selectEvent(fresh);
    }
    return data;
  }, [selectEvent]);

  // after sign in: bring back the auction that was selected last time
  useEffect(() => {
    if (!admin) { setEventRestoring(false); return undefined; }
    let off = false;
    setEventRestoring(true);
    api.getEvents()
      .then(list => {
        if (off) return;
        setEvents(list);
        let id = null;
        try { id = localStorage.getItem(ACTIVE_KEY); } catch (e) { /* ignore */ }
        const found = list.find(e => e._id === id);
        if (found && !activeRef.current) selectEvent(found);
        else if (id && !found) { try { localStorage.removeItem(ACTIVE_KEY); } catch (e) { /* ignore */ } }
      })
      .catch(() => {})
      .finally(() => { if (!off) setEventRestoring(false); });
    return () => { off = true; };
  }, [admin, selectEvent]);

  return (
    <AppContext.Provider value={{
      admin, setAdmin, authLoading, login, logout,
      players, setPlayers,
      teams, setTeams,
      currentAuction, setCurrentAuction,
      stats, setStats,
      events, setEvents,
      activeEvent, setActiveEvent: selectEvent, eventRestoring,
      toast, showToast,
      loading, setLoading,
      refreshPlayers, refreshTeams, refreshAuction, refreshStats, refreshEvents,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);