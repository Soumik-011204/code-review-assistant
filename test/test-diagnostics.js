const assert = require('node:assert/strict');
const { reviewCode, reviewCodeDetailed } = require('../src/ai');

const sampleDiff = [
  '--- a/calc.js',
  '+++ b/calc.js',
  '@@ -1,3 +1,3 @@',
  ' function addOne(n) {',
  '-  return n + 1;',
  '+  return n + 2;',
  ' }'
].join('\n');

function mockOllamaSequence(responses) {
  let idx = 0;
  global.fetch = async () => {
    const content = responses[idx++];
    return {
      ok: true,
      status: 200,
      json: async () => ({ done: true, message: { content } })
    };
  };
}

async function run() {
  const originalFetch = global.fetch;
  try {
    // 1. Accepted finding + no diagnostics leaked into reviewCode() string
    mockOllamaSequence([
      JSON.stringify({ categories: ['Functionality'], findings: [{ file: 'calc.js', evidence: 'return n + 2;', issue: 'Adds 2', fix: 'return n + 1;' }] }),
      JSON.stringify({ findings: [{ file: 'calc.js', evidence: 'BEFORE (base revision)\n  return n + 1;\nAFTER (proposed revision)\n  return n + 2;', input: '1', before_output: '2', after_output: '3', behavior_changed: true, severity: 'medium', issue: 'For input 1, BEFORE returns 2 and AFTER returns 3.', fix: 'Change back to return n + 1;' }] })
    ]);
    const comment = await reviewCode(sampleDiff);
    assert.ok(comment.includes('**calc.js (medium)**'));
    assert.ok(!comment.includes('findingDecisions'));
    assert.ok(!comment.includes('BEFORE (base revision)'));

    // 2. Distinguish all rejection and deduplication reasons
    mockOllamaSequence([
      JSON.stringify({ categories: [], findings: [] }),
      JSON.stringify({
        findings: [
          'not-an-object',
          { file: 'calc.js', evidence: 'return n + 2;', severity: 'medium', issue: '', fix: 'fix' },
          { file: 'other.js', evidence: 'return n + 2;', severity: 'medium', issue: 'x', fix: 'y' },
          { file: 'calc.js', evidence: 'return n + 999;', severity: 'medium', issue: 'x', fix: 'y' },
          { file: 'calc.js', evidence: 'BEFORE (base revision)', severity: 'medium', issue: 'x', fix: 'y' },
          { file: 'calc.js', evidence: 'return n + 2;', severity: 'critical', issue: 'x', fix: 'y' },
          { file: 'calc.js', evidence: 'return n + 2;', severity: 'high', issue: 'Valid bug', fix: 'Fix it' },
          { file: 'calc.js', evidence: 'return n + 2;', severity: 'high', issue: 'Valid bug', fix: 'Fix it' }
        ]
      })
    ]);
    const mixed = await reviewCodeDetailed(sampleDiff);
    assert.equal(mixed.diagnostics.verdictType, 'issues');
    assert.deepEqual(
      mixed.diagnostics.findingDecisions.map(d => [d.status, d.reason]),
      [
        ['rejected', 'malformed_output'],
        ['rejected', 'missing_fields'],
        ['rejected', 'unknown_file_path'],
        ['rejected', 'unmatched_evidence'],
        ['rejected', 'unmatched_evidence'],
        ['rejected', 'invalid_severity'],
        ['accepted', 'accepted'],
        ['deduplicated', 'duplicate']
      ]
    );

    // 3. Failed verification must remain distinguishable from a clean verdict
    mockOllamaSequence([
      JSON.stringify({ categories: [], findings: [] }),
      JSON.stringify({ findings: [{ file: 'calc.js', evidence: 'hallucinated()', severity: 'low', issue: 'bad', fix: 'fix' }] })
    ]);
    const incomplete = await reviewCodeDetailed(sampleDiff);
    assert.equal(incomplete.diagnostics.verdictType, 'incomplete');
    assert.ok(incomplete.review.startsWith('Review incomplete.'));

    // 4. Equivalent behavior produces a clean verdict (not incomplete)
    mockOllamaSequence([
      JSON.stringify({ categories: [], findings: [] }),
      JSON.stringify({ findings: [{ file: 'calc.js', evidence: 'return n + 2;', input: '1', before_output: '2', after_output: '2', behavior_changed: false, severity: 'low', issue: 'No behavioral change.', fix: '' }] })
    ]);
    const cleanEq = await reviewCodeDetailed(sampleDiff);
    assert.equal(cleanEq.diagnostics.verdictType, 'clean');
    assert.equal(cleanEq.review, 'No supported issues found.');
    assert.equal(cleanEq.diagnostics.findingDecisions[0].reason, 'equivalent_behavior');

    // 5. Malformed stage JSON attaches diagnostics to thrown error
    mockOllamaSequence(['{not valid json']);
    await assert.rejects(
      () => reviewCodeDetailed(sampleDiff),
      err => err.diagnostics && err.diagnostics.candidateStage.error?.code === 'malformed_output'
    );

    // 6. Convention violation is NOT dropped when behavior_changed is false
    mockOllamaSequence([
      JSON.stringify({ categories: ['Convention'], findings: [] }),
      JSON.stringify({ findings: [{ file: 'calc.js', evidence: 'return n + 2;', input: '1', before_output: '2', after_output: '2', behavior_changed: false, convention_violation: true, severity: 'low', issue: 'Violates convention.', fix: 'Apply convention.' }] })
    ]);
    const conv = await reviewCodeDetailed(sampleDiff, [{ pattern: 'use helper', category: 'style' }]);
    assert.equal(conv.diagnostics.verdictType, 'issues');
    assert.equal(conv.diagnostics.findingDecisions[0].status, 'accepted');

    // 7. Explicit behavior_changed: true is not suppressed by sameBeforeAfter string coincidence
    mockOllamaSequence([
      JSON.stringify({ categories: [], findings: [] }),
      JSON.stringify({ findings: [{ file: 'calc.js', evidence: 'return n + 2;', input: '1', before_output: '2', after_output: '2', behavior_changed: true, severity: 'medium', issue: 'Loop bound bug.', fix: 'Fix loop.' }] })
    ]);
    const explicitDiff = await reviewCodeDetailed(sampleDiff);
    assert.equal(explicitDiff.diagnostics.verdictType, 'issues');
    assert.equal(explicitDiff.diagnostics.findingDecisions[0].status, 'accepted');

    // 8. Transient HTTP 500 from Ollama is retried once
    let callCount = 0;
    global.fetch = async () => {
      callCount++;
      if (callCount === 1) return { ok: false, status: 500, json: async () => ({}) };
      return { ok: true, status: 200, json: async () => ({ done: true, message: { content: JSON.stringify({ categories: [], findings: [] }) } }) };
    };
    const retried = await reviewCodeDetailed(sampleDiff);
    assert.equal(retried.diagnostics.verdictType, 'clean');
    assert.equal(callCount, 3);

    // 9. Real Git metadata (new file mode, index, deleted +++ /dev/null, no-newline)
    const realGitDiff = [
      'diff --git a/average.py b/average.py',
      'new file mode 100644',
      'index 0000000..f7a5a8d',
      '--- /dev/null',
      '+++ b/average.py',
      '@@ -0,0 +1,2 @@',
      '+def average(values):',
      '+    return sum(values) / len(values)',
      '\\ No newline at end of file',
      'diff --git a/old.py b/old.py',
      'deleted file mode 100644',
      'index 811d6d6..0000000',
      '--- a/old.py',
      '+++ /dev/null',
      '@@ -1,1 +0,0 @@',
      '-def old(): return 1'
    ].join('\n');
    mockOllamaSequence([
      JSON.stringify({ categories: [], findings: [] }),
      JSON.stringify({
        findings: [{
          file: 'average.py',
          evidence: 'diff --git a/average.py b/average.py\nnew file mode 100644\nindex 0000000..f7a5a8d\n--- /dev/null\n+++ b/average.py\n@@ -0,0 +1,2 @@\ndef average(values):\nreturn sum(values) / len(values)\n\\ No newline at end of file',
          input: '[]',
          before_output: 'None',
          after_output: 'ZeroDivisionError',
          behavior_changed: true,
          severity: 'high',
          issue: 'Empty list causes ZeroDivisionError.',
          fix: 'Guard with if not values: return 0'
        }]
      })
    ]);
    const gitMetaResult = await reviewCodeDetailed(realGitDiff);
    assert.equal(gitMetaResult.diagnostics.verdictType, 'issues');
    assert.ok('old.py' in gitMetaResult.diagnostics.parsedDiffFiles);
    assert.ok(!('/dev/null' in gitMetaResult.diagnostics.parsedDiffFiles));

    console.log('PASS: all diagnostic classification, evidence, and clean-vs-incomplete tests passed.');
  } finally {
    global.fetch = originalFetch;
  }
}

run().catch(err => { console.error(err); process.exitCode = 1; });
