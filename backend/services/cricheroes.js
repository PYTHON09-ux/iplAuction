// Optional stats lookup by mobile number.
//
// CricHeroes does not publish a public, documented API, so nothing here calls a CricHeroes
// address on its own. If you have access to an endpoint (partner access or your own service),
// set these in the server environment and the "Fetch stats" button starts working:
//   CRICHEROES_STATS_URL   e.g. https://your-service.example.com/stats
//   CRICHEROES_API_KEY     optional, sent as a Bearer token
// The endpoint is called as GET <url>?mobile=<10 digits> and must answer with JSON that has
// matches, runs, wickets and average (either at the top level or inside "stats" / "data").
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

async function lookupStats(mobile) {
  const url = process.env.CRICHEROES_STATS_URL;
  if (!url) return { ok: false, reason: 'Stats lookup is not configured on the server. Enter the stats by hand.' };
  try {
    const headers = { Accept: 'application/json' };
    if (process.env.CRICHEROES_API_KEY) headers.Authorization = `Bearer ${process.env.CRICHEROES_API_KEY}`;
    const r = await fetch(`${url}${url.includes('?') ? '&' : '?'}mobile=${encodeURIComponent(mobile)}`, { headers });
    if (!r.ok) return { ok: false, reason: `The stats service answered with ${r.status}` };
    const d = await r.json();
    const src = d.stats || d.data || d;
    return { ok: true, stats: { matches: num(src.matches), runs: num(src.runs), wickets: num(src.wickets), average: num(src.average) } };
  } catch (e) {
    return { ok: false, reason: e.message || 'Stats lookup failed' };
  }
}

module.exports = { lookupStats };