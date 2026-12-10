// Run the existing extractor tests and the real webhook handler without external services.
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');

const Module = require('node:module');

async function main() {
  const diff = '--- a/math.js\n+++ b/math.js\n@@ -1 +1 @@\n-return total / count;\n+return total / 0;';
  const review = 'Handle division by zero before returning.';
  const calls = [];
  let handler;
  const originalLoad = Module._load;
  Module._load = function (name, parent, ...rest) {
    if (name === './models/Pattern') return {};
    if (name === '../models/Settings') return { findOne: () => ({ lean: async () => null }) };
    if (name === 'dotenv') return { config() {} };

    if (name === 'express') return { Router: () => ({ post(path, fn) { handler = fn; } }) };
    if (name === '../github') return {
      async getPRDiff(...args) { calls.push(['diff', ...args]); return diff; },
      async postComment(...args) { calls.push(['post', ...args]); }
    };
    if (name === '../patterns') return {
      async getPatterns(repo) { calls.push(['memory', repo]); return [{ pattern: 'guard zero divisors', category: 'reliability' }]; },
      async saveExtractedPatterns(...args) { calls.push(['learn', ...args]); }
    };
    if (name === '../models/Review') return { async create(row) { calls.push(['save', row]); } };
    return originalLoad.call(this, name, parent, ...rest);
  };
  try {
    require('./test-patterns');
    require('../src/routes/webhook');
  } finally {
    Module._load = originalLoad;
  }
  process.env.GITHUB_WEBHOOK_SECRET = 'baseline-local-test';

  global.fetch = async (url, opts) => {
    assert.equal(new URL(url).hostname, '127.0.0.1');
    const prompt = JSON.parse(JSON.parse(opts.body).messages[1].content);
    assert.ok(prompt.changes.includes('return total / 0;'));
    assert.equal(prompt.conventions[0].pattern, 'guard zero divisors');
    calls.push(['model']);
    return { ok: true, json: async () => ({ done: true, message: { content: JSON.stringify({ findings: [{ file: "math.js", evidence: "return total / 0;", severity: "medium", issue: review, fix: "Restore the original divisor." }] }) } }) };
  };
  let completion;
  let responseCode;
  const transport = {
    request(options, respond) {
      assert.equal(options.path, '/webhook/github');
      const chunks = [];
      const request = new EventEmitter();
      request.write = chunk => chunks.push(Buffer.from(chunk));
      request.end = () => {
        const rawBody = Buffer.concat(chunks);
        const req = { headers: options.headers, rawBody, body: JSON.parse(rawBody) };
        const res = {
          status(code) { responseCode = code; return this; },
          send(body) {
            const response = new EventEmitter();
            response.statusCode = responseCode;
            respond(response);
            response.emit('data', body);
            response.emit('end');
          }
        };
        completion = handler(req, res);
      };
      return request;
    }
  };
  Module._load = function (name, parent, ...rest) {
    if (name === 'http') return transport;
    if (name === 'dotenv') return { config() {} };
    return originalLoad.call(this, name, parent, ...rest);
  };
  try {
    require('./test-webhook');
  } finally {
    Module._load = originalLoad;
  }
  await completion;
  assert.equal(responseCode, 200);
  assert.deepEqual(calls.map(call => call[0]), ['diff', 'memory', 'model', 'model', 'post', 'save', 'learn']);
  assert.deepEqual(calls[0].slice(1), ['Soumik-011204', 'spms-backend', 42]);
  assert.equal(calls[1][1], 'Soumik-011204/spms-backend');
  assert.ok(calls[4][4].includes(review));
  assert.ok(calls[5][1].reviewText.includes(review));
  assert.ok(calls[6][2].includes(review));
  console.log('PASS: signed webhook reached review, comment, history and pattern persistence using test doubles.');

}
main().catch(err => { console.error(err); process.exitCode = 1; });



