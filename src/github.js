require('dotenv').config();
const { Octokit } = require('@octokit/rest');

function getOctokitClient() {
  const token = process.env.GITHUB_TOKEN;
  if (!token || token === 'paste_your_github_token_here') {
    console.warn('[!] GITHUB_TOKEN is not set in .env. Real GitHub API calls will fail until configured.');
  }
  return new Octokit({ auth: token });
}

// Get the code changes (diff) for a PR
async function getPRDiff(owner, repo, prNumber) {
  const octokit = getOctokitClient();
  const { data } = await octokit.pulls.get({
    owner,
    repo,
    pull_number: prNumber,
    mediaType: { format: 'diff' },
  });
  return data; // this is a plain-text diff string
}

// Post a comment on the PR
async function postComment(owner, repo, prNumber, body) {
  const octokit = getOctokitClient();
  await octokit.issues.createComment({
    owner,
    repo,
    issue_number: prNumber, // PR comments use the "issues" endpoint in GitHub's API
    body,
  });
}

module.exports = { getPRDiff, postComment, getOctokitClient };
