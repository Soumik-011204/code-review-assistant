const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const { getPRDiff, postComment } = require('../github');
const { reviewCode } = require('../ai');
const { getPatterns, saveExtractedPatterns } = require('../patterns');
const Review = require('../models/Review');
const Settings = require('../models/Settings');

const MAX_SEEN_DELIVERIES = 1000;
const seenDeliveries = new Map();
const inFlightPRs = new Set();

function recordDelivery(deliveryId) {
  if (seenDeliveries.has(deliveryId)) return false;
  if (seenDeliveries.size >= MAX_SEEN_DELIVERIES) {
    const oldestKey = seenDeliveries.keys().next().value;
    seenDeliveries.delete(oldestKey);
  }
  seenDeliveries.set(deliveryId, Date.now());
  return true;
}

// Verify GitHub webhook HMAC-SHA256 signature
function verifySignature(req) {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  if (!secret || secret === 'choose_any_random_long_string_here') {
    return false;
  }

  const signature = req.headers['x-hub-signature-256'];
  if (typeof signature !== 'string' || !/^sha256=[0-9a-f]{64}$/.test(signature) || !Buffer.isBuffer(req.rawBody)) return false;

  const hmac = crypto.createHmac('sha256', secret);
  const payload = req.rawBody ? req.rawBody : JSON.stringify(req.body);
  const digest = 'sha256=' + hmac.update(payload).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(digest));
}

router.post('/', async (req, res) => {
  if (!verifySignature(req)) {
    return res.status(401).send('Invalid signature');
  }

  const deliveryId = req.headers['x-github-delivery'];
  if (typeof deliveryId === 'string' && deliveryId.trim()) {
    if (!recordDelivery(deliveryId.trim())) {
      return res.status(200).send('Duplicate delivery ignored');
    }
  }

  const event = req.body;

  // GitHub sends ping event on webhook creation
  if (req.headers['x-github-event'] === 'ping') {
    console.log('[OK] Received GitHub ping event. Webhook is connected successfully!');
    return res.status(200).send('PONG');
  }

  // Only act on PR opened, synchronize (new commits pushed), or reopened
  if (!event || !event.pull_request || (event.action !== 'opened' && event.action !== 'synchronize' && event.action !== 'reopened')) {
    return res.status(200).send('Ignored - not a PR open/update event');
  }

  const owner = event.repository?.owner?.login;
  const repo = event.repository?.name;
  const prNumber = event.pull_request?.number;
  if (typeof owner !== 'string' || !owner || typeof repo !== 'string' || !repo || !Number.isInteger(prNumber) || prNumber <= 0) {
    return res.status(400).send('Invalid PR payload');
  }

  const repoName = `${owner}/${repo}`;
  const prKey = `${repoName}#${prNumber}`;
  if (inFlightPRs.has(prKey)) {
    return res.status(200).send('Review already in progress');
  }
  inFlightPRs.add(prKey);

  // Acknowledge receipt to GitHub immediately (avoids timeout & retries)
  res.status(200).send('Received');

  try {
    console.log(`[CRA] Reviewing PR #${prNumber} on ${repoName} (Action: ${event.action})`);

    // 1. Fetch the diff from GitHub
    const diff = await getPRDiff(owner, repo, prNumber);

    if (!diff || diff.trim().length === 0) {
      console.log(`[CRA] PR #${prNumber} has no code changes in diff. Skipping AI review.`);
      return;
    }

    // 2. Retrieve approved conventions for this repository
    const knownPatterns = await getPatterns(repoName, diff);
    console.log(`[CRA] Loaded ${knownPatterns.length} known patterns for ${repoName}`);

    // 3. Request AI review from local model
    const settings = (!Settings.db || Settings.db.readyState === 1)
      ? await Settings.findOne({ repoName }).lean().catch(() => null)
      : null;
    const reviewText = await reviewCode(diff, knownPatterns, settings || {});

    // 4. Post review comment to GitHub PR
    const commentBody = `### 🤖 Code Review Assistant (CRA) Feedback\n\n${reviewText}\n\n---\n*CRA remembers team conventions and continuously learns from feedback.*`;
    await postComment(owner, repo, prNumber, commentBody);

    // 5. Save the review to MongoDB
    if (!Review.db || Review.db.readyState === 1) {
      await Review.create({
        repoName,
        prNumber,
        reviewText,
      });
    }

    // 6. Extract and persist new or repeated patterns
    await saveExtractedPatterns(repoName, reviewText);

    console.log(`[OK] Review posted & patterns updated for PR #${prNumber}`);
  } catch (err) {
    console.error('[X] Error processing webhook event:', err.message);
  } finally {
    inFlightPRs.delete(prKey);
  }
});

module.exports = router;
