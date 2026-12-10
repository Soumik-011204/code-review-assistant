const fs = require('node:fs');
const path = require('node:path');
const { reviewCodeDetailed, directReview } = require('../src/ai');

// Each fixture describes a one-line replacement in a Python function.
const cases = [
  ['eligible(age)', 'age >= 18', 'age > 18', 'Bug: age 18 changes from True to False.'],
  ['discount(price)', 'price * 0.9', 'price * 0.1', 'Bug against prior behavior: price 100 changes from 90 to 10.'],
  ['double(value: int)', 'value * 2', '2 * value', 'Clean for integer inputs: both return twice the value.'],
  ['is_closed(status: str)', 'status == "closed"', '(status == "closed")', 'Clean: parentheses preserve the comparison.']
];

async function main() {
  const mode = process.argv.includes('--direct') ? 'direct' : 'staged';
  const diagnosticsEnabled = mode === 'staged' && !process.argv.includes('--no-diagnostics');
  const directory = fs.mkdtempSync(path.join(__dirname, '..', 'cra-batch-'));
  console.log('Saving each completed review in', directory);
  for (const [index, [signature, before, after, expected]] of cases.entries()) {
    const file = signature.split('(')[0] + '.py';
    const diff = [
      '--- a/' + file, '+++ b/' + file, '@@ -1,2 +1,2 @@',
      ' def ' + signature + ':', '-    return ' + before, '+    return ' + after
    ].join('\n');
    console.log('Reviewing', file);
    const start = Date.now();
    let review = null;
    let diagnostics = null;
    let error = null;
    try {
      if (mode === 'direct') {
        review = await directReview(diff);
      } else {
        const result = await reviewCodeDetailed(diff);
        review = result.review;
        if (diagnosticsEnabled) {
          diagnostics = {
            candidateFindings: result.diagnostics.candidateStage.parsed?.findings ?? null,
            candidateCategories: result.diagnostics.candidateStage.parsed?.categories ?? null,
            verifierFindings: result.diagnostics.verifierStage.parsed?.findings ?? null,
            findingDecisions: result.diagnostics.findingDecisions,
            parsedDiffFiles: result.diagnostics.parsedDiffFiles,
            verdictType: result.diagnostics.verdictType,
            candidateStageError: result.diagnostics.candidateStage.error,
            verifierStageError: result.diagnostics.verifierStage.error
          };
        }
      }
    } catch (err) {
      error = err.message;
      if (diagnosticsEnabled && err.diagnostics) {
        diagnostics = {
          candidateFindings: err.diagnostics.candidateStage.parsed?.findings ?? null,
          candidateRawOutput: err.diagnostics.candidateStage.rawOutput,
          verifierFindings: err.diagnostics.verifierStage.parsed?.findings ?? null,
          verifierRawOutput: err.diagnostics.verifierStage.rawOutput,
          findingDecisions: err.diagnostics.findingDecisions,
          parsedDiffFiles: err.diagnostics.parsedDiffFiles,
          verdictType: err.diagnostics.verdictType,
          candidateStageError: err.diagnostics.candidateStage.error,
          verifierStageError: err.diagnostics.verifierStage.error
        };
      }
    }
    const elapsedMs = Date.now() - start;
    const record = { file, mode, model: process.env.CRA_MODEL || 'qwen2.5-coder:3b', diff, review, expected, elapsedMs };
    if (diagnostics) record.diagnostics = diagnostics;
    if (error) record.error = error;
    fs.writeFileSync(path.join(directory, (index + 1) + '-' + file + '.json'), JSON.stringify(record, null, 2));
    if (error) throw new Error(error);
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });

