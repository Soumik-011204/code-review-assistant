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

async function getPatterns(repoName) {
  try {
    return await Pattern.find({ repoName }).sort({ frequency: -1 }).limit(10);
  } catch (err) {
    console.error('[X] Error fetching patterns:', err.message);
    return [];
  }
}

module.exports = { extractPatterns, saveExtractedPatterns, getPatterns };
