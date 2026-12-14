const fs = require('node:fs');
const path = require('node:path');

const NOISE_PATTERNS = [
  /^(lgtm|looks good|nice|thanks|thank you|good idea|agreed|makes sense|done|fixed|sgtm|\+1)\W*$/i,
  /^(why|how)\b.{0,45}\?$/i
];

function cleanCommentText(body) {
  return String(body || '')
    .replace(/```suggestion[\s\S]*?```/g, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractSuggestionBlock(body) {
  const m = /```suggestion[^\r\n]*\r?\n([\s\S]*?)```/.exec(String(body || ''));
  return m ? m[1].trim() : '';
}

function isActionableComment(comment) {
  if (!comment || !comment.path || !comment.diff_hunk) return false;
  if (!/\.(?:py|js|mjs|cjs|ts|tsx|jsx)$/.test(comment.path)) return false;
  const suggestion = extractSuggestionBlock(comment.body);
  const cleaned = cleanCommentText(comment.body);
  if (suggestion && cleaned.length <= 900) return true;
  if (cleaned.length < 25 || cleaned.length > 900) return false;
  if (NOISE_PATTERNS.some(re => re.test(cleaned))) return false;
  return /\b(should|must|need|avoid|use|missing|bug|error|fail|crash|wrong|instead|redundant|check|return|null|none|undefined|security|type|fix|remove|rename|prefer|invalid|race|leak|handle|could|would|better|edge|empty|guard|async|await|const)\b/i.test(cleaned);
}

function inferSeverity(text) {
  if (/\b(security|vuln|injection|bypass|crash|panic|exception|corrupt|leak|race|deadlock|overflow|null|none)\b/i.test(text)) {
    return 'high';
  }
  if (/\b(bug|wrong|fail|missing|error|invalid|instead|should|must|broken|regression)\b/i.test(text)) {
    return 'medium';
  }
  return 'low';
}

function extractEvidenceFromHunk(hunk) {
  const lines = String(hunk || '')
    .split(/\r?\n/)
    .filter(l => /^[ +\-]/.test(l) && !l.startsWith('---') && !l.startsWith('+++'));
  const tail = lines.slice(-6).map(l => l.slice(1).trimEnd()).filter(l => l.trim().length > 0);
  return tail.join('\n').slice(0, 600);
}

function extractDiffFiles(diff) {
  const set = new Set();
  for (const line of String(diff || '').split(/\r?\n/)) {
    if (line.startsWith('+++ b/')) set.add(line.slice(6).split('\t')[0].trim());
  }
  return set;
}

function buildDataset(rawFile, outFile, options = {}) {
  const maxTotal = options.maxTotal || 1500;
  const curatedFile = options.curatedFile || path.join(__dirname, 'reviews.jsonl');

  const allRaw = [];
  if (fs.existsSync(curatedFile)) {
    for (const line of fs.readFileSync(curatedFile, 'utf8').split(/\r?\n/).filter(Boolean)) {
      allRaw.push({ source: 'curated', row: JSON.parse(line) });
    }
  }
  if (fs.existsSync(rawFile)) {
    for (const line of fs.readFileSync(rawFile, 'utf8').split(/\r?\n/).filter(Boolean)) {
      try {
        allRaw.push({ source: 'github', row: JSON.parse(line) });
      } catch {}
    }
  }

  const seenDiffNorm = new Set();
  const issueRows = [];
  const cleanRows = [];

  for (const { source, row } of allRaw) {
    if (!row || typeof row.diff !== 'string' || !row.diff.trim() || row.diff.length > 6500) continue;
    const norm = row.diff.replace(/\s+/g, ' ').trim();
    if (seenDiffNorm.has(norm)) continue;
    seenDiffNorm.add(norm);

    if (source === 'curated') {
      const target = row.findings?.length ? issueRows : cleanRows;
      target.push(row);
      continue;
    }

    const diffFiles = extractDiffFiles(row.diff);
    if (!diffFiles.size) continue;

    const extracted = [];
    const usedFiles = new Set();
    for (const c of row.reviewComments || []) {
      if (!isActionableComment(c) || !diffFiles.has(c.path) || usedFiles.has(c.path)) continue;
      const evidence = extractEvidenceFromHunk(c.diff_hunk);
      if (!evidence) continue;
      const cleanedBody = cleanCommentText(c.body);
      const suggestion = extractSuggestionBlock(c.body);
      const issueText = cleanedBody || 'Reviewer suggested an inline code replacement.';
      extracted.push({
        file: c.path,
        evidence,
        severity: inferSeverity(issueText),
        issue: issueText,
        fix: suggestion ? `Apply suggested code change:\n${suggestion}` : issueText
      });
      usedFiles.add(c.path);
      if (extracted.length >= 3) break;
    }

    if (extracted.length > 0) {
      issueRows.push({
        repository: row.repository,
        license: row.license,
        prNumber: row.prNumber,
        prUrl: row.prUrl,
        diff: row.diff,
        findings: extracted
      });
    } else if ((row.reviewComments || []).length === 0 && row.diff.length <= 3500) {
      cleanRows.push({
        repository: row.repository,
        license: row.license,
        prNumber: row.prNumber,
        prUrl: row.prUrl,
        diff: row.diff,
        findings: []
      });
    }
  }

  // Balance: keep all real issue rows, plus up to 1.25x repo-balanced clean rows (~45% issue / 55% clean)
  const maxClean = Math.min(cleanRows.length, Math.round(issueRows.length * 1.25), Math.max(0, maxTotal - issueRows.length));
  const cleanByRepo = new Map();
  for (const r of cleanRows) {
    if (!cleanByRepo.has(r.repository)) cleanByRepo.set(r.repository, []);
    cleanByRepo.get(r.repository).push(r);
  }
  const selectedClean = [];
  let idx = 0;
  while (selectedClean.length < maxClean) {
    let addedInRound = false;
    for (const list of cleanByRepo.values()) {
      if (idx < list.length && selectedClean.length < maxClean) {
        selectedClean.push(list[idx]);
        addedInRound = true;
      }
    }
    if (!addedInRound) break;
    idx++;
  }

  const finalRows = [...issueRows, ...selectedClean].slice(0, maxTotal);
  fs.writeFileSync(outFile, finalRows.map(r => JSON.stringify(r)).join('\n') + (finalRows.length ? '\n' : ''));
  console.log(JSON.stringify({
    rawInputRows: allRaw.length,
    issueRows: issueRows.length,
    availableCleanRows: cleanRows.length,
    selectedCleanRows: selectedClean.length,
    totalWritten: finalRows.length,
    outFile
  }, null, 2));
}

const rawPath = process.argv[2] || path.join(__dirname, 'raw_candidates_1500.jsonl');
const outPath = process.argv[3] || path.join(__dirname, 'reviews_1500.jsonl');
buildDataset(rawPath, outPath, { maxTotal: 1500 });
