const mongoose = require('mongoose');
const Pattern = require('./models/Pattern');

// Keyword-based pattern extraction for the MVP.
function extractPatterns(reviewText) {
  if (!reviewText || typeof reviewText !== 'string') return [];
  const found = [];

  if (/camelCase/i.test(reviewText)) {
    found.push({ pattern: 'camelCase naming', category: 'naming' });
  }
  if (/async\/await|async await/i.test(reviewText)) {
    found.push({ pattern: 'prefer async/await', category: 'style' });
  }
  if (/error handling|try\/catch|try-catch/i.test(reviewText)) {
    found.push({ pattern: 'missing error handling', category: 'reliability' });
  }
  if (/const|let\s+instead\s+of\s+var|avoid\s+var/i.test(reviewText)) {
    found.push({ pattern: 'use const/let instead of var', category: 'style' });
  }
  if (/input validation|sanitize|validation/i.test(reviewText)) {
    found.push({ pattern: 'require input validation', category: 'security' });
  }

  return found;
}

async function saveExtractedPatterns(repoName, reviewText) {
  if (Pattern.db && mongoose.connection.readyState !== 1) return;
  const patterns = extractPatterns(reviewText);
  for (const p of patterns) {
    try {
      const existing = await Pattern.findOne({ repoName, pattern: p.pattern });
      if (existing) {
        existing.frequency += 1;
        existing.lastSeen = new Date();
        await existing.save();
      } else {
        await Pattern.create({ repoName, ...p });
      }
    } catch (err) {
      console.error(`[X] Error saving pattern "${p.pattern}":`, err.message);
    }
  }
}

async function getPatterns(repoName, diff = '') {
  try {
    if (Pattern.db && mongoose.connection.readyState !== 1) return [];
    const candidates = await Pattern.find({ repoName, status: 'approved' }).sort({ frequency: -1 }).limit(40).lean();
    if (!diff || !process.env.CRA_EMBED_MODEL || candidates.length < 2) return candidates.slice(0, 10);
    try {
      const response = await fetch('http://127.0.0.1:11434/api/embed', {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: process.env.CRA_EMBED_MODEL, input: [diff.slice(0, 4000), ...candidates.map(p => p.pattern)] })
      });
      if (!response.ok) throw new Error('Embedding request failed');
      const { embeddings } = await response.json();
      if (!Array.isArray(embeddings) || embeddings.length !== candidates.length + 1) throw new Error('Incomplete embeddings');
      const [query, ...vectors] = embeddings;
      if (!Array.isArray(query) || !query.length || !embeddings.every(v => Array.isArray(v) && v.length === query.length && v.every(Number.isFinite))) throw new Error('Invalid embedding dimensions');
      return candidates.map((rule, i) => ({
        rule, score: vectors[i].reduce((sum, val, j) => sum + val * query[j], 0)
      })).sort((a,b) => b.score - a.score).slice(0, 10).map(item => item.rule);
    } catch {
      console.warn('Semantic retrieval unavailable. Using approved rules ranked by frequency.');
      return candidates.slice(0, 10);
    }
  } catch (err) {
    console.error('[X] Error fetching patterns:', err.message);
    return [];
  }
}

module.exports = { extractPatterns, saveExtractedPatterns, getPatterns };


