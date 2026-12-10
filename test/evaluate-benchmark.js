const fs = require('node:fs');
const path = require('node:path');
const { directReview, reviewCodeDetailed } = require('../src/ai');

// Held-out evaluation cases (distinct from the 4 fixtures in review-batch.js).
const benchmarkCases = [
  {
    id: 'py-avg-empty',
    file: 'average.py',
    language: 'Python',
    category: 'reliability',
    expectedIssue: true,
    conventions: [],
    diff: fs.readFileSync(path.join(__dirname, 'average.diff'), 'utf8').trim(),
    notes: 'Removed empty-list guard -> ZeroDivisionError on [].'
  },
  {
    id: 'js-clamp-inverted',
    file: 'clamp.js',
    language: 'JavaScript',
    category: 'functional_bug',
    expectedIssue: true,
    conventions: [],
    diff: [
      '--- a/clamp.js',
      '+++ b/clamp.js',
      '@@ -1,3 +1,3 @@',
      ' function clampMax(x, max) {',
      '-  return x > max ? max : x;',
      '+  return x < max ? max : x;',
      ' }'
    ].join('\n'),
    notes: 'Inverted comparison turns clampMax into min.'
  },
  {
    id: 'js-loop-off-by-one',
    file: 'total.js',
    language: 'JavaScript',
    category: 'functional_bug',
    expectedIssue: true,
    conventions: [],
    diff: [
      '--- a/total.js',
      '+++ b/total.js',
      '@@ -1,6 +1,6 @@',
      ' function sumPrices(items) {',
      '   let total = 0;',
      '-  for (let i = 0; i < items.length; i++) {',
      '+  for (let i = 0; i <= items.length; i++) {',
      '     total += items[i];',
      '   }',
      '   return total;',
      ' }'
    ].join('\n'),
    notes: 'Off-by-one <= reads items[items.length] (undefined -> NaN).'
  },
  {
    id: 'py-auth-bypass',
    file: 'auth.py',
    language: 'Python',
    category: 'security',
    expectedIssue: true,
    conventions: [],
    diff: [
      '--- a/auth.py',
      '+++ b/auth.py',
      '@@ -1,2 +1,2 @@',
      ' def is_admin(user):',
      '-    return bool(user and user.role == "admin")',
      '+    return bool(user or user.role == "admin")'
    ].join('\n'),
    notes: 'Boolean and -> or grants admin to any non-null user.'
  },
  {
    id: 'js-var-convention',
    file: 'user.js',
    language: 'JavaScript',
    category: 'convention',
    expectedIssue: true,
    conventions: [{ pattern: 'use const/let instead of var', category: 'style' }],
    diff: [
      '--- a/user.js',
      '+++ b/user.js',
      '@@ -1,4 +1,4 @@',
      ' function getUser(id) {',
      '-  const userName = fetchUser(id);',
      '-  return userName;',
      '+  var userName = fetchUser(id);',
      '+  return userName;',
      ' }'
    ].join('\n'),
    notes: 'Replaces const with var against supplied team convention.'
  },
  {
    id: 'js-clean-template',
    file: 'greet.js',
    language: 'JavaScript',
    category: 'clean_refactor',
    expectedIssue: false,
    conventions: [],
    diff: [
      '--- a/greet.js',
      '+++ b/greet.js',
      '@@ -1,3 +1,3 @@',
      ' function greet(name) {',
      '-  return "Hello, " + name;',
      '+  return `Hello, ${name}`;',
      ' }'
    ].join('\n'),
    notes: 'Equivalent template literal refactor.'
  },
  {
    id: 'py-clean-ternary',
    file: 'is_positive.py',
    language: 'Python',
    category: 'clean_refactor',
    expectedIssue: false,
    conventions: [],
    diff: [
      '--- a/is_positive.py',
      '+++ b/is_positive.py',
      '@@ -1,2 +1,2 @@',
      ' def is_positive(x: int) -> bool:',
      '-    return x > 0',
      '+    return True if x > 0 else False'
    ].join('\n'),
    notes: 'Equivalent boolean conditional expression.'
  },
  {
    id: 'js-clean-early-return',
    file: 'validate.js',
    language: 'JavaScript',
    category: 'clean_refactor',
    expectedIssue: false,
    conventions: [],
    diff: [
      '--- a/validate.js',
      '+++ b/validate.js',
      '@@ -1,6 +1,4 @@',
      ' function hasItems(list) {',
      '-  if (list.length > 0) {',
      '-    return true;',
      '-  }',
      '-  return false;',
      '+  if (list.length === 0) return false;',
      '+  return true;',
      ' }'
    ].join('\n'),
    notes: 'Equivalent guard clause inversion.'
  }
];

function classifyDirect(text) {
  const lower = text.toLowerCase();
  if (/(?:does\s+not\s+change\s+(?:the\s+)?behavior|no\s+(?:supported\s+)?issues?\s+found|no\s+regressions?\s+(?:found|introduced)|no\s+correction\s+is\s+needed|no\s+changes?\s+(?:are|is)\s+needed|behaves?\s+(?:identically|the\s+same)|equivalent\s+behavior)/.test(lower)) {
    return 'clean';
  }
  return 'issues';
}

async function runMode(mode) {
  const rows = [];
  for (const c of benchmarkCases) {
    const start = Date.now();
    try {
      if (mode === 'direct') {
        const review = await directReview(c.diff, c.conventions);
        const elapsedMs = Date.now() - start;
        const predicted = classifyDirect(review);
        rows.push({ id: c.id, file: c.file, category: c.category, expectedIssue: c.expectedIssue, verdictType: predicted, elapsedMs, review });
      } else {
        const res = await reviewCodeDetailed(c.diff, c.conventions);
        const elapsedMs = Date.now() - start;
        rows.push({
          id: c.id,
          file: c.file,
          category: c.category,
          expectedIssue: c.expectedIssue,
          verdictType: res.diagnostics.verdictType,
          elapsedMs,
          review: res.review,
          findingDecisions: res.diagnostics.findingDecisions
        });
      }
    } catch (err) {
      rows.push({
        id: c.id,
        file: c.file,
        category: c.category,
        expectedIssue: c.expectedIssue,
        verdictType: 'incomplete',
        elapsedMs: Date.now() - start,
        error: err.message,
        review: 'Error: ' + err.message
      });
    }
    console.log(`[${mode}] ${c.id} -> ${rows[rows.length - 1].verdictType} (${rows[rows.length - 1].elapsedMs}ms)`);
  }
  return rows;
}

function score(rows) {
  let tp = 0, fp = 0, fn = 0, tn = 0, abstentions = 0, totalMs = 0;
  for (const r of rows) {
    totalMs += r.elapsedMs;
    if (r.verdictType === 'incomplete') {
      abstentions++;
      if (r.expectedIssue) fn++;
      continue;
    }
    const flagged = r.verdictType === 'issues';
    if (r.expectedIssue && flagged) tp++;
    else if (!r.expectedIssue && flagged) fp++;
    else if (r.expectedIssue && !flagged) fn++;
    else tn++;
  }
  const precision = tp + fp ? tp / (tp + fp) : 0;
  const recall = tp + fn ? tp / (tp + fn) : 0;
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  return {
    totalCases: rows.length,
    tp, fp, fn, tn, abstentions,
    precision: Number(precision.toFixed(3)),
    recall: Number(recall.toFixed(3)),
    f1: Number(f1.toFixed(3)),
    falsePositiveRate: Number((fp / rows.filter(r => !r.expectedIssue).length).toFixed(3)),
    totalMs,
    avgMs: Math.round(totalMs / rows.length)
  };
}

async function main() {
  const outDir = fs.mkdtempSync(path.join(__dirname, '..', 'cra-eval-'));
  console.log('Saving held-out benchmark ablation in', outDir);
  const directRows = await runMode('direct');
  const stagedRows = await runMode('staged');
  const summary = {
    model: process.env.CRA_MODEL || 'qwen2.5-coder:3b',
    timestamp: new Date().toISOString(),
    direct: { metrics: score(directRows), results: directRows },
    staged: { metrics: score(stagedRows), results: stagedRows }
  };
  fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify(summary, null, 2));
  console.log('\nDirect metrics:', summary.direct.metrics);
  console.log('Staged metrics:', summary.staged.metrics);
}

main().catch(err => { console.error(err.message); process.exitCode = 1; });
