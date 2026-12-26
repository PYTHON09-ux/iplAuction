/**
 * Tiny cache for the public viewer feed (GET /events/:token/live).
 * Why: with polling, every viewer ran 4 database queries every few seconds. On Atlas free tier
 * (shared CPU, ~100 operations per second) a few dozen viewers is enough to make everything slow.
 *   - answers are kept for ttlMs
 *   - many requests arriving together share ONE database read (no stampede)
 *   - realtime.refresh()/emit* call invalidate(), so the next request after a change is always fresh
 */
const store = new Map();      // key -> { eventId, at, body }
const inflight = new Map();   // key -> { p, gen }
let gen = 0;                  // bumped on every invalidation so an older, slower read can never be stored

async function wrap(key, ttlMs, build) {
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.body;
  const running = inflight.get(key);
  if (running && running.gen === gen) return running.p;
  const startGen = gen;
  const p = (async () => {
    try {
      const r = await build();                       // build() returns { eventId, body } or null when not found
      if (!r) return null;
      if (startGen === gen) store.set(key, { eventId: String(r.eventId), at: Date.now(), body: r.body });
      return r.body;
    } finally {
      if (inflight.get(key)?.p === p) inflight.delete(key);
    }
  })();
  inflight.set(key, { p, gen: startGen });
  return p;
}

function invalidate(eventId) {
  gen += 1;
  if (eventId === undefined || eventId === null) { store.clear(); return; }
  const id = String(eventId);
  for (const [k, v] of store) if (v.eventId === id) store.delete(k);
}

module.exports = { wrap, invalidate, _size: () => store.size };
