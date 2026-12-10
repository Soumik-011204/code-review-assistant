const fs = require('node:fs');
const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { Octokit } = require('@octokit/rest');

const ALLOWED_LICENSES = new Set(['MIT', 'Apache-2.0', 'BSD-3-Clause', 'BSD-2-Clause', 'ISC']);

function parseArgs(argv) {
  const repos = [];
  let limit = 5;
  let outFile = path.join(__dirname, 'raw_candidates.jsonl');
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--limit' && argv[i + 1]) {
      limit = Math.max(1, parseInt(argv[++i], 10) || 5);
    } else if (arg === '--out' && argv[i + 1]) {
      outFile = path.resolve(argv[++i]);
    } else if (/^[\w.-]+\/[\w.-]+$/.test(arg)) {
      repos.push(arg);
    }
  }
  return { repos, limit, outFile };
}

async function collectRepo(octokit, repoSlug, limit) {
  const [owner, repo] = repoSlug.split('/');
  const { data: repoMeta } = await octokit.repos.get({ owner, repo });
  const license = repoMeta.license?.spdx_id;
  if (!license || !ALLOWED_LICENSES.has(license)) {
    console.warn(`[SKIP] ${repoSlug}: license "${license || 'NONE'}" is not in allowed permissive list (${[...ALLOWED_LICENSES].join(', ')})`);
    return [];
  }

  const { data: pulls } = await octokit.pulls.list({
    owner,
    repo,
    state: 'closed',
    sort: 'updated',
    direction: 'desc',
    per_page: Math.min(limit * 2, 30)
  });

  const rows = [];
  for (const pr of pulls) {
    if (rows.length >= limit) break;
    const [{ data: diff }, { data: reviewComments }, { data: issueComments }] = await Promise.all([
      octokit.pulls.get({ owner, repo, pull_number: pr.number, mediaType: { format: 'diff' } }),
      octokit.pulls.listReviewComments({ owner, repo, pull_number: pr.number, per_page: 20 }),
      octokit.issues.listComments({ owner, repo, issue_number: pr.number, per_page: 20 })
    ]);

    if (typeof diff !== 'string' || !diff.trim() || diff.length > 12000) continue;

    const comments = [
      ...reviewComments.map(c => ({ type: 'inline', path: c.path, body: c.body })),
      ...issueComments.map(c => ({ type: 'issue', body: c.body }))
    ].filter(c => typeof c.body === 'string' && c.body.trim());

    rows.push({
      repository: repoSlug,
      license,
      prNumber: pr.number,
      prUrl: pr.html_url,
      diff,
      reviewComments: comments,
      findings: []
    });
  }
  console.log(`[OK] ${repoSlug} (${license}): collected ${rows.length} candidate PR diffs`);
  return rows;
}

async function main() {
  const { repos, limit, outFile } = parseArgs(process.argv.slice(2));
  if (!repos.length) {
    console.log('Usage: node training/collect-github-prs.js owner/repo1 owner/repo2 owner/repo3 [--limit 5] [--out training/raw_candidates.jsonl]');
    process.exitCode = 1;
    return;
  }
  if (!process.env.GITHUB_TOKEN) {
    throw new Error('GITHUB_TOKEN is required in .env');
  }

  const octokit = new Octokit({ auth: process.env.GITHUB_TOKEN });
  const allRows = [];
  for (const slug of repos) {
    const rows = await collectRepo(octokit, slug, limit);
    allRows.push(...rows);
  }
  fs.writeFileSync(outFile, allRows.map(r => JSON.stringify(r)).join('\n') + (allRows.length ? '\n' : ''));
  console.log(`Saved ${allRows.length} raw candidate PRs to ${outFile}`);
}

main().catch(err => { console.error(err.message); process.exitCode = 1; });
