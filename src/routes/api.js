const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Pattern = require('../models/Pattern');
const Review = require('../models/Review');

function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

// GET /api/patterns - List all learned conventions
router.get('/patterns', async (req, res) => {
  try {
    if (!isDbConnected()) {
      return res.json([]);
    }
    const filter = req.query.repo ? { repoName: req.query.repo } : {};
    const patterns = await Pattern.find(filter).sort({ frequency: -1 });
    res.json(patterns);
  } catch (err) {
    console.error('[X] /api/patterns error:', err.message);
    res.status(500).json({ error: err.message, patterns: [] });
  }
});

// GET /api/reviews - List recent PR reviews
router.get('/reviews', async (req, res) => {
  try {
    if (!isDbConnected()) {
      return res.json([]);
    }
    const filter = req.query.repo ? { repoName: req.query.repo } : {};
    const limit = parseInt(req.query.limit, 10) || 10;
    const reviews = await Review.find(filter).sort({ createdAt: -1 }).limit(limit);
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
        totalReviews: 0,
        topPatterns: [],
        dbConnected: false,
      });
    }
    const totalPatterns = await Pattern.countDocuments();
    const totalReviews = await Review.countDocuments();
    const topPatterns = await Pattern.find().sort({ frequency: -1 }).limit(5);
    res.json({
      totalPatterns,
      totalReviews,
      topPatterns,
      dbConnected: true,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
