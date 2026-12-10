// Run from the project root: node test/review-diff.js path/to/example.diff
const fs = require('node:fs');
const { performance } = require('node:perf_hooks');

async function main() {
  const path = process.argv[2];
  if (!path) throw new Error('Supply a unified diff file.');
  const diff = fs.readFileSync(path, 'utf8');
  if (!diff.trim()) throw new Error('The diff is empty.');
  const { reviewCode } = require('../src/ai');
  const started = performance.now();
  const review = await reviewCode(diff, []);
  console.log(JSON.stringify({ elapsedMs: Math.round(performance.now() - started), review }, null, 2));
}

main().catch(err => { console.error(err.message); process.exitCode = 1; });
