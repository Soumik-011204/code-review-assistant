const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const { getPRDiff, postComment } = require('../github');
const { reviewCode } = require('../ai');
const { getPatterns, saveExtractedPatterns } = require('../patterns');
const Review = require('../models/Review');

// Verify GitHub webhook HMAC-SHA256 signature
function verifySignature(req) {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  if (!secret || secret === 'choose_any_random_long_string_here') {
    // If secret is not set yet in dev, allow requests but warn
    return true;
  }

  const signature = req.headers['x-hub-signature-256'];
  if (!signature) return false;

  const hmac = crypto.createHmac('sha256', secret);
  // Use rawBody buffer if saved by express.json({ verify }), otherwise JSON stringified body
  const payload = req.rawBody ? req.rawBody : JSON.stringify(req.body);
  const digest = 'sha256=' + hmac.update(payload).digest('hex');
  return signature === digest;
}

router.post('/', async (req, res) => {
  if (!verifySignature(req)) {
    return res.status(401).send('Invalid signature');
  }

  const event = req.body;

  // GitHub sends ping event on webhook creation
  if (req.headers['x-github-event'] === 'ping') {
    console.log('[OK] Received GitHub ping event. Webhook is connected successfully!');
    return res.status(200).send('PONG');
  }

  // Only act on PR opened, synchronize (new commits pushed), or reopened
  if (!event.pull_request || (event.action !== 'opened' && event.action !== 'synchronize' && event.action !== 'reopened')) {
    return res.status(200).send('Ignored - not a PR open/update event');
  }

  // Acknowledge receipt to GitHub immediately (avoids timeout & retries)
  res.status(200).send('Received');

  try {
    const owner = event.repository.owner.login;
    const repo = event.repository.name;
    const prNumber = event.pull_request.number;
    const repoName = `${owner}/${repo}`;

    console.log(`[CRA] Reviewing PR #${prNumber} on ${repoName} (Action: ${event.action})`);

    // 1. Fetch the diff from GitHub
    const diff = await getPRDiff(owner, repo, prNumber);

    if (!diff || diff.trim().length === 0) {
      console.log(`[CRA] PR #${prNumber} has no code changes in diff. Skipping AI review.`);
      return;
    }

    // 2. Retrieve past learned conventions for this repository
    const knownPatterns = await getPatterns(repoName);
    console.log(`[CRA] Loaded ${knownPatterns.length} known patterns for ${repoName}`);

    // 3. Request AI review from OpenAI
    const reviewText = await reviewCode(diff, knownPatterns);

    // 4. Post review comment to GitHub PR
    const commentBody = `### 🤖 Code Review Assistant (CRA) Feedback\n\n${reviewText}\n\n---\n*CRA remembers team conventions and continuously learns from feedback.*`;
    await postComment(owner, repo, prNumber, commentBody);

    // 5. Save the review to MongoDB
    await Review.create({
      repoName,
      prNumber,
      reviewText,
    });

    // 6. Extract and persist new or repeated patterns
    await saveExtractedPatterns(repoName, reviewText);

    console.log(`[OK] Review posted & patterns updated for PR #${prNumber}`);
  } catch (err) {
    console.error('[X] Error processing webhook event:', err.message);
  }
});

module.exports = router;
