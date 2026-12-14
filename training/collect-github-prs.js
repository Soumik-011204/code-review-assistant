const fs = require('node:fs');
const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { Octokit } = require('@octokit/rest');

const ALLOWED_LICENSES = new Set(['MIT', 'Apache-2.0', 'BSD-3-Clause', 'BSD-2-Clause', 'ISC']);
const CODE_EXT_RE = /^\+\+\+\s+b\/.+\.(?:py|js|mjs|cjs|ts|tsx|jsx)\b/m;

function hasCodeChanges(diff) {
  return typeof diff === 'string' && CODE_EXT_RE.test(diff);
}

function parseArgs(argv) {
  const repos = [];
  let limit = 5;
  let maxPerRepo = 200;
  let maxDiffChars = 12000;
  let mergedOnly = false;
  let resume = false;
  let outFile = path.join(__dirname, 'raw_candidates.jsonl');
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--limit' && argv[i + 1]) {
      limit = Math.max(1, parseInt(argv[++i], 10) || 5);
    } else if (arg === '--max-per-repo' && argv[i + 1]) {
      maxPerRepo = Math.max(1, parseInt(argv[++i], 10) || 200);
    } else if (arg === '--max-diff-chars' && argv[i + 1]) {
      maxDiffChars = Math.max(500, parseInt(argv[++i], 10) || 12000);
    } else if (arg === '--merged-only') {
      mergedOnly = true;
    } else if (arg === '--resume') {
      resume = true;
    } else if (arg === '--out' && argv[i + 1]) {
      outFile = path.resolve(argv[++i]);
    } else if (/^[\w.-]+\/[\w.-]+$/.test(arg)) {
      repos.push(arg);
    }
  }
  return { repos, limit, maxPerRepo, maxDiffChars, mergedOnly, resume, outFile };
}

async function checkRateLimit(octokit) {
  const { data } = await octokit.rateLimit.get();
  return data.rate;
}

async function collectRepo(octokit, repoSlug, options, seenKeys) {
  const { repoLimit, maxDiffChars, mergedOnly, onRow, stopFlag } = options;
  const [owner, repo] = repoSlug.split('/');
  const { data: repoMeta } = await octokit.repos.get({ owner, repo });
  const license = repoMeta.license?.spdx_id;
  if (!license || !ALLOWED_LICENSES.has(license)) {
    console.warn(`[SKIP] ${repoSlug}: license "${license || 'NONE'}" is not in allowed permissive list (${[...ALLOWED_LICENSES].join(', ')})`);
    return 0;
  }

  let collected = 0;
  let page = 1;
  const maxPages = 12;

  while (collected < repoLimit && page <= maxPages && !stopFlag.stopped) {
    const { data: pulls, headers } = await octokit.pulls.list({
      owner,
      repo,
      state: 'closed',
      sort: 'updated',
      direction: 'desc',
      per_page: 100,
      page
    });

    const rem = Number(headers['x-ratelimit-remaining'] ?? 9999);
    if (rem < 120) {
      console.warn(`[RATE] Stopping early at remaining=${rem} to protect token quota.`);
      stopFlag.stopped = true;
      break;
    }
    if (!pulls.length) break;

    const candidates = pulls.filter(pr => {
      if (mergedOnly && !pr.merged_at) return false;
      const key = `${repoSlug}#${pr.number}`;
      return !seenKeys.has(key);
    });

    const batchSize = 6;
    for (let i = 0; i < candidates.length && collected < repoLimit && !stopFlag.stopped; i += batchSize) {
      const batch = candidates.slice(i, i + batchSize);
      const results = await Promise.all(batch.map(async pr => {
        try {
          const [diffRes, reviewRes] = await Promise.all([
            octokit.pulls.get({ owner, repo, pull_number: pr.number, mediaType: { format: 'diff' } }),
            octokit.pulls.listReviewComments({ owner, repo, pull_number: pr.number, per_page: 25 })
          ]);
          const diff = diffRes.data;
          if (typeof diff !== 'string' || !diff.trim() || diff.length > maxDiffChars || !hasCodeChanges(diff)) {
            return { pr, skip: true, remaining: Number(reviewRes.headers?.['x-ratelimit-remaining'] ?? 9999) };
          }
          const comments = reviewRes.data
            .map(c => ({
              type: 'inline',
              path: c.path,
              line: c.line || c.original_line || null,
              diff_hunk: c.diff_hunk || '',
              author: c.user?.login || '',
              isBot: c.user?.type === 'Bot',
              body: c.body
            }))
            .filter(c => typeof c.body === 'string' && c.body.trim() && !c.isBot);

          return {
            pr,
            skip: false,
            remaining: Number(reviewRes.headers?.['x-ratelimit-remaining'] ?? 9999),
            row: {
              repository: repoSlug,
              license,
              prNumber: pr.number,
              prUrl: pr.html_url,
              title: pr.title,
              mergedAt: pr.merged_at,
              diff,
              reviewComments: comments,
              findings: []
            }
          };
        } catch (err) {
          if (err.status === 403 || err.status === 429) {
            stopFlag.stopped = true;
          }
          return { pr, skip: true, remaining: 9999 };
        }
      }));

      for (const item of results) {
        if (item.remaining < 120) stopFlag.stopped = true;
        seenKeys.add(`${repoSlug}#${item.pr.number}`);
        if (!item.skip && item.row && collected < repoLimit) {
          onRow(item.row);
          collected++;
        }
      }
    }
    page++;
  }

  console.log(`[OK] ${repoSlug} (${license}): collected ${collected} candidate PR diffs`);
  return collected;
}

async function main() {
  const { repos, limit, maxPerRepo, maxDiffChars, mergedOnly, resume, outFile } = parseArgs(process.argv.slice(2));
  if (!repos.length) {
    console.log('Usage: node training/collect-github-prs.js owner/repo1 owner/repo2 ... [--limit 1500] [--max-per-repo 200] [--merged-only] [--resume] [--out training/raw_candidates.jsonl]');
    process.exitCode = 1;
    return;
  }
  if (!process.env.GITHUB_TOKEN) {
    throw new Error('GITHUB_TOKEN is required in .env');
  }

  const seenKeys = new Set();
  let existingCount = 0;
  if (resume && fs.existsSync(outFile)) {
    for (const line of fs.readFileSync(outFile, 'utf8').split(/\r?\n/)) {
      if (!line.trim()) continue;
      try {
        const rec = JSON.parse(line);
        if (rec.repository && rec.prNumber) seenKeys.add(`${rec.repository}#${rec.prNumber}`);
        existingCount++;
      } catch {}
    }
    console.log(`[RESUME] Loaded ${existingCount} existing candidates from ${outFile}`);
  } else {
    fs.writeFileSync(outFile, '');
  }

  const octokit = new Octokit({ auth: process.env.GITHUB_TOKEN });
  const rate = await checkRateLimit(octokit);
  console.log(`[RATE] GitHub API remaining: ${rate.remaining}/${rate.limit}`);

  let totalCount = existingCount;
  const stopFlag = { stopped: false };
  const fd = fs.openSync(outFile, 'a');

  try {
    for (const slug of repos) {
      if (totalCount >= limit || stopFlag.stopped) break;
      const needed = Math.min(maxPerRepo, limit - totalCount);
      await collectRepo(
        octokit,
        slug,
        {
          repoLimit: needed,
          maxDiffChars,
          mergedOnly,
          stopFlag,
          onRow: row => {
            fs.writeSync(fd, JSON.stringify(row) + '\n');
            totalCount++;
          }
        },
        seenKeys
      );
    }
  } finally {
    fs.closeSync(fd);
  }

  console.log(`Saved total ${totalCount} raw candidate PRs to ${outFile}`);
}

main().catch(err => { console.error(err.message); process.exitCode = 1; });
