const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

function lev(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}
const sim = (a, b) => {
  if (!a || !b) return 0;
  if (a.length >= 2 && b.startsWith(a)) return 0.95;     // still typing
  return 1 - lev(a, b) / Math.max(a.length, b.length);
};
function score(query, name) {
  const qt = query.split(' '), nt = name.split(' ');
  const perWord = qt.reduce((s, q) => s + Math.max(...nt.map(n => sim(q, n))), 0) / qt.length;
  const whole = sim(query.replace(/ /g, ''), name.replace(/ /g, ''));
  return Math.max(perWord, whole);
}
// returns the best matching items, closest first
function fuzzyFind(query, items, getName, { min = 0.6, max = 8 } = {}) {
  const q = norm(query);
  if (q.replace(/ /g, '').length < 3) return [];
  return items.map(it => ({ it, s: score(q, norm(getName(it))) }))
    .filter(x => x.s >= min).sort((a, b) => b.s - a.s).slice(0, max).map(x => x.it);
}
module.exports = { fuzzyFind };