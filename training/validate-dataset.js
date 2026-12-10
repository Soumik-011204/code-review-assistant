const fs = require('node:fs');
const path = require('node:path');

const ALLOWED_LICENSES = new Set(['MIT', 'Apache-2.0', 'BSD-3-Clause', 'BSD-2-Clause', 'ISC']);

function normalizeDiff(diff) {
  return String(diff || '').replace(/\s+/g, ' ').trim();
}

function tokenShingles(text, k = 4) {
  const tokens = normalizeDiff(text).split(' ').filter(Boolean);
  const set = new Set();
  for (let i = 0; i <= tokens.length - k; i++) {
    set.add(tokens.slice(i, i + k).join(' '));
  }
  return set;
}

function jaccard(setA, setB) {
  if (!setA.size || !setB.size) return 0;
  let inter = 0;
  for (const x of setA) if (setB.has(x)) inter++;
  return inter / (setA.size + setB.size - inter);
}

function loadEvalSignatures() {
  const evalDiffs = [];
  const batchPath = path.join(__dirname, '..', 'test', 'review-batch.js');
  if (fs.existsSync(batchPath)) {
    const txt = fs.readFileSync(batchPath, 'utf8');
    const regex = /\['([^']+)',\s*'([^']+)',\s*'([^']+)'/g;
    let m;
    while ((m = regex.exec(txt)) !== null) {
      const file = m[1].split('(')[0] + '.py';
      evalDiffs.push(`--- a/${file} +++ b/${file} @@ -1,2 +1,2 @@ def ${m[1]}: -    return ${m[2]} +    return ${m[3]}`);
    }
  }
  const avgPath = path.join(__dirname, '..', 'test', 'average.diff');
  if (fs.existsSync(avgPath)) {
    evalDiffs.push(fs.readFileSync(avgPath, 'utf8'));
  }
  return evalDiffs.map(d => ({ norm: normalizeDiff(d), shingles: tokenShingles(d) }));
}

function validateJsonl(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8').split(/\r?\n/).filter(Boolean);
  const evalRefs = loadEvalSignatures();
  const seen = new Set();
  const repos = new Set();
  const errors = [];
  const nearDuplicates = [];
  let cleanCount = 0;
  let issueCount = 0;

  raw.forEach((line, idx) => {
    const rowNum = idx + 1;
    let rec;
    try {
      rec = JSON.parse(line);
    } catch (e) {
      errors.push(`Row ${rowNum}: invalid JSON (${e.message})`);
      return;
    }

    for (const key of ['repository', 'license', 'diff']) {
      if (typeof rec[key] !== 'string' || !rec[key].trim()) {
        errors.push(`Row ${rowNum}: missing or empty "${key}"`);
      }
    }
    if (typeof rec.license === 'string' && !ALLOWED_LICENSES.has(rec.license.trim())) {
      errors.push(`Row ${rowNum}: unapproved or missing permissive license "${rec.license}"`);
    }
    if (!Array.isArray(rec.findings)) {
      errors.push(`Row ${rowNum}: "findings" must be an array`);
      return;
    }

    for (const [fIdx, f] of rec.findings.entries()) {
      for (const k of ['file', 'evidence', 'issue', 'fix']) {
        if (typeof f?.[k] !== 'string' || !f[k].trim()) {
          errors.push(`Row ${rowNum} finding ${fIdx}: missing or empty "${k}"`);
        }
      }
      if (!['low', 'medium', 'high'].includes(f?.severity)) {
        errors.push(`Row ${rowNum} finding ${fIdx}: invalid severity "${f?.severity}"`);
      }
    }

    if (rec.findings.length === 0) cleanCount++;
    else issueCount++;

    if (typeof rec.repository === 'string' && rec.repository.trim()) {
      repos.add(rec.repository.trim());
    }

    const norm = normalizeDiff(rec.diff);
    if (seen.has(norm)) {
      errors.push(`Row ${rowNum}: duplicate normalized diff`);
    }
    seen.add(norm);

    const shingles = tokenShingles(rec.diff);
    for (const ref of evalRefs) {
      if (norm === ref.norm) {
        errors.push(`Row ${rowNum}: exact evaluation fixture leakage detected`);
      } else if (jaccard(shingles, ref.shingles) >= 0.7) {
        nearDuplicates.push(`Row ${rowNum}: high similarity (${jaccard(shingles, ref.shingles).toFixed(2)}) with eval fixture`);
      }
    }
  });

  if (repos.size < 3) {
    errors.push(`Need at least 3 distinct repositories for train/val/test split (found ${repos.size})`);
  }

  return {
    file: filePath,
    rows: raw.length,
    distinctRepos: repos.size,
    cleanExamples: cleanCount,
    issueExamples: issueCount,
    nearDuplicates,
    errors,
    passed: errors.length === 0
  };
}

const target = process.argv[2] || path.join(__dirname, 'sample_reviews.jsonl');
const report = validateJsonl(target);
console.log(JSON.stringify(report, null, 2));
if (!report.passed) process.exitCode = 1;
