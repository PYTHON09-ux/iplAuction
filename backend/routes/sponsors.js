const express = require('express');
const multer = require('multer');
const router = express.Router();
const Sponsor = require('../models/Sponsor');
const AuctionEvent = require('../models/AuctionEvent');
const auth = require('../middleware/auth');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    /^image\/(png|jpe?g|webp|gif|svg\+xml)$/.test(file.mimetype) ? cb(null, true) : cb(new Error('Only image files are allowed')),
});

const TIER_RANK = { Title: 0, Associate: 1, Partner: 2 };

// GET list (public). ?token=VIEWERTOKEN (viewer page) or ?auctionEvent=ID (admin)
router.get('/', async (req, res) => {
  try {
    let eventId = req.query.auctionEvent;
    if (!eventId && req.query.token) {
      const ev = await AuctionEvent.findOne({ viewerToken: String(req.query.token).toUpperCase() }).select('_id');
      if (!ev) return res.json([]);
      eventId = ev._id;
    }
    if (!eventId) return res.status(400).json({ error: 'token or auctionEvent is required' });
    const rows = await Sponsor.find({ auctionEvent: eventId }).sort('order createdAt').lean();
    rows.sort((a, b) => (TIER_RANK[a.tier] - TIER_RANK[b.tier]) || (a.order - b.order));
    res.json(rows.map(s => ({
      _id: s._id,
      name: s.name,
      tier: s.tier,
      imagePath: s.imageType ? `/sponsors/${s._id}/image?v=${new Date(s.updatedAt).getTime()}` : '',
    })));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET image (public, cacheable)
router.get('/:id/image', async (req, res) => {
  try {
    const s = await Sponsor.findById(req.params.id).select('+image imageType');
    if (!s || !s.image) return res.status(404).end();
    res.set('Content-Type', s.imageType || 'image/png');
    res.set('Cache-Control', 'public, max-age=86400');
    res.send(s.image);
  } catch (err) { res.status(500).end(); }
});

// POST create (admin) - multipart: auctionEvent, name, tier, image (optional)
router.post('/', auth, (req, res) => {
  upload.single('image')(req, res, async (uploadErr) => {
    if (uploadErr) return res.status(400).json({ error: uploadErr.message });
    try {
      const { auctionEvent, name, tier } = req.body;
      if (!auctionEvent || !name || !name.trim()) return res.status(400).json({ error: 'Event and sponsor name are required' });
      const count = await Sponsor.countDocuments({ auctionEvent });
      const doc = new Sponsor({ auctionEvent, name: name.trim(), tier: tier || 'Partner', order: count });
      if (req.file) { doc.image = req.file.buffer; doc.imageType = req.file.mimetype; }
      await doc.save();
      res.status(201).json({ _id: doc._id, name: doc.name, tier: doc.tier, imagePath: doc.imageType ? `/sponsors/${doc._id}/image?v=${Date.now()}` : '' });
    } catch (err) { res.status(400).json({ error: err.message }); }
  });
});

// DELETE (admin)
router.delete('/:id', auth, async (req, res) => {
  try {
    await Sponsor.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;