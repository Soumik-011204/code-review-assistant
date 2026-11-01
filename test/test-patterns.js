const { extractPatterns } = require('../src/patterns');

console.log('🧪 Running Pattern Extraction Unit Tests...\n');

const testCases = [
  {
    name: 'Detects camelCase and async/await',
    input: 'Please rename user_name to userName to follow camelCase conventions. Also prefer async/await over raw promises.',
    expected: ['camelCase naming', 'prefer async/await'],
  },
  {
    name: 'Detects error handling and var usage',
    input: 'Missing error handling in try/catch block. Use const/let instead of var declarations.',
    expected: ['missing error handling', 'use const/let instead of var'],
  },
  {
    name: 'Empty when no matching conventions',
    input: 'LGTM! Looks good to merge.',
    expected: [],
  }
];

let passed = 0;

testCases.forEach((tc, idx) => {
  const result = extractPatterns(tc.input);
  const patternNames = result.map(p => p.pattern);
  const isMatch = tc.expected.every(e => patternNames.includes(e)) && patternNames.length === tc.expected.length;

  if (isMatch) {
    console.log(`[PASS] Test ${idx + 1}: ${tc.name}`);
    passed++;
  } else {
    console.error(`[FAIL] Test ${idx + 1}: ${tc.name}`);
    console.error(`       Expected:`, tc.expected);
    console.error(`       Got:     `, patternNames);
  }
});

console.log(`\nResults: ${passed}/${testCases.length} tests passed.`);
if (passed !== testCases.length) {
  process.exit(1);
}
