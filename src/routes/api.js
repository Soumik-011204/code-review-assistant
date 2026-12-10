const express = require('express');
const crypto = require('crypto');
const mongoose = require('mongoose');
const router = express.Router();
const Pattern = require('../models/Pattern');
const Review = require('../models/Review');
const Settings = require('../models/Settings');

function hasValidAdminToken(req) {
  const expected = process.env.CRA_ADMIN_TOKEN;
  const header = req.get('Authorization');
  if (!expected || typeof header !== 'string' || !header.startsWith('Bearer ')) {
    return false;
  }
  const provided = Buffer.from(header.slice(7));
  const target = Buffer.from(expected);
  if (provided.length !== target.length) return false;
  return crypto.timingSafeEqual(provided, target);
}

function requireAuth(req, res, next) {
  if (!hasValidAdminToken(req)) {
    return res.sendStatus(403);
  }
  next();
}

router.use(requireAuth);

router.put('/admin/settings', async (req, res) => {
  const { repoName, language, tone } = req.body;
  if (typeof repoName !== 'string' || !/^[\w.-]+\/[\w.-]+$/.test(repoName) ||
      !Settings.schema.path('language').enumValues.includes(language) ||
      !Settings.schema.path('tone').enumValues.includes(tone)) return res.sendStatus(400);
  try {
    await Settings.updateOne({ repoName }, { $set: { language, tone } }, { upsert: true, runValidators: true });
    res.sendStatus(204);
  } catch { res.sendStatus(503); }
});

router.put('/admin/pattern/:id', async (req, res) => {
  const { repoName, status } = req.body;
  if (!mongoose.isValidObjectId(req.params.id) || typeof repoName !== 'string' || !['approved', 'rejected', 'deprecated'].includes(status)) return res.sendStatus(400);
  try {
    const result = await Pattern.updateOne({ _id: req.params.id, repoName }, { $set: { status } });
    res.sendStatus(result.matchedCount ? 204 : 404);
  } catch { res.sendStatus(503); }
});

function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

// GET /api/settings - List repository language/tone settings
router.get('/settings', async (req, res) => {
  try {
    if (!isDbConnected()) return res.json([]);
    const filter = req.query.repo ? { repoName: String(req.query.repo) } : {};
    const settings = await Settings.find(filter).sort({ repoName: 1 }).lean();
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: err.message, settings: [] });
  }
});

// GET /api/patterns - List learned conventions
router.get('/patterns', async (req, res) => {
  try {
    if (!isDbConnected()) return res.json([]);
    const filter = {};
    if (req.query.repo) filter.repoName = String(req.query.repo);
    if (req.query.status && ['suggested', 'approved', 'rejected', 'deprecated'].includes(req.query.status)) {
      filter.status = String(req.query.status);
    }
    const patterns = await Pattern.find(filter).sort({ frequency: -1 }).lean();
    res.json(patterns);
  } catch (err) {
    console.error('[X] /api/patterns error:', err.message);
    res.status(500).json({ error: err.message, patterns: [] });
  }
});

// GET /api/reviews - List recent PR reviews
router.get('/reviews', async (req, res) => {
  try {
    if (!isDbConnected()) return res.json([]);
    const filter = req.query.repo ? { repoName: String(req.query.repo) } : {};
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
    const reviews = await Review.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
    res.json(reviews);
  } catch (err) {
    console.error('[X] /api/reviews error:', err.message);
    res.status(500).json({ error: err.message, reviews: [] });
  }
});

// GET /api/stats - High-level summary metrics
router.get('/stats', async (req, res) => {
  try {
    if (!isDbConnected()) {
      return res.json({
        totalPatterns: 0,
        approvedPatterns: 0,
        suggestedPatterns: 0,
        totalReviews: 0,
        topPatterns: [],
        dbConnected: false,
      });
    }
    const [totalPatterns, approvedPatterns, suggestedPatterns, totalReviews, topPatterns] = await Promise.all([
      Pattern.countDocuments(),
      Pattern.countDocuments({ status: 'approved' }),
      Pattern.countDocuments({ status: 'suggested' }),
      Review.countDocuments(),
      Pattern.find().sort({ frequency: -1 }).limit(5).lean()
    ]);
    res.json({
      totalPatterns,
      approvedPatterns,
      suggestedPatterns,
      totalReviews,
      topPatterns,
      dbConnected: true,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
