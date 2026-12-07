// Tiny in-memory limiter for the public endpoints (login and registration).
const hits = new Map();

module.exports = (max, windowMs) => (req, res, next) => {
  const ip = String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim();
  const key = `${ip}|${req.baseUrl}${req.path}`;
  const now = Date.now();
  const list = (hits.get(key) || []).filter(t => now - t < windowMs);
  if (list.length >= max) return res.status(429).json({ error: 'Too many attempts. Please try again later.' });
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) hits.clear();
  next();
};