const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const Module = require('node:module');

function signBody(rawBody, secret) {
  return 'sha256=' + crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
}

function createFakeRouter() {
  const routes = [];
  function compile(pattern) {
    const keys = [];
    const regexStr = pattern.replace(/:([^/]+)/g, (_, k) => {
      keys.push(k);
      return '([^/]+)';
    });
    return { keys, regex: new RegExp('^' + regexStr + '$') };
  }
  const router = {
    use(prefixOrFn, maybeFn) {
      if (typeof prefixOrFn === 'function') {
        routes.push({ method: 'USE', prefix: '/', fn: prefixOrFn });
      } else {
        routes.push({ method: 'USE', prefix: prefixOrFn, fn: maybeFn });
      }
      return router;
    },
    get(path, fn) { routes.push({ method: 'GET', ...compile(path), fn }); return router; },
    post(path, fn) { routes.push({ method: 'POST', ...compile(path), fn }); return router; },
    put(path, fn) { routes.push({ method: 'PUT', ...compile(path), fn }); return router; },
    dispatch({ method = 'GET', url = '/', headers = {}, body = undefined, rawBody = undefined }) {
      return new Promise((resolve, reject) => {
        const [pathname, queryStr = ''] = url.split('?');
        const query = Object.fromEntries(new URLSearchParams(queryStr));
        const normalizedHeaders = {};
        for (const [k, v] of Object.entries(headers)) normalizedHeaders[k.toLowerCase()] = v;

        let statusCode = 200;
        let sent = false;
        const finish = text => {
          if (sent) return;
          sent = true;
          resolve({ status: statusCode, text });
        };

        const req = {
          method,
          url,
          path: pathname,
          query,
          headers: normalizedHeaders,
          params: {},
          body,
          rawBody,
          get(name) { return normalizedHeaders[name.toLowerCase()]; }
        };
        const res = {
          status(code) { statusCode = code; return res; },
          sendStatus(code) { statusCode = code; finish(String(code)); return res; },
          send(val) { finish(typeof val === 'string' ? val : JSON.stringify(val)); return res; },
          json(val) { finish(JSON.stringify(val)); return res; }
        };

        (async () => {
          for (const layer of routes) {
            if (sent) break;
            if (layer.method === 'USE') {
              if (pathname === layer.prefix || pathname.startsWith(layer.prefix === '/' ? '/' : layer.prefix + '/')) {
                let nextCalled = false;
                await layer.fn(req, res, () => { nextCalled = true; });
                if (!nextCalled && !sent) break;
              }
              continue;
            }
            if (layer.method !== method) continue;
            const m = layer.regex.exec(pathname);
            if (!m) continue;
            req.params = {};
            layer.keys.forEach((k, idx) => { req.params[k] = decodeURIComponent(m[idx + 1]); });
            await layer.fn(req, res);
          }
          if (!sent) finish('');
        })().catch(reject);
      });
    }
  };
  return router;
}

async function run() {
  const originalLoad = Module._load;
  let diffCalls = 0;
  let releaseDiff;

  const mockSettings = [];
  const mockPatterns = [
    { _id: '64a1b2c3d4e5f60718293a4b', repoName: 'owner/repo', pattern: 'camelCase naming', category: 'naming', status: 'suggested', frequency: 2 }
  ];
  const mockReviews = [
    { _id: '64a1b2c3d4e5f60718293a4c', repoName: 'owner/repo', prNumber: 1, reviewText: 'Sample review', createdAt: new Date().toISOString() }
  ];

  Module._load = function (name, parent, ...rest) {
    if (name === 'express') return { Router: createFakeRouter };
    if (name === 'mongoose') {
      return {
        connection: { readyState: 1 },
        isValidObjectId: id => /^[0-9a-fA-F]{24}$/.test(String(id))
      };
    }
    if (name === '../models/Pattern' || name === './models/Pattern') {
      return {
        find: (filter = {}) => ({
          sort: () => ({
            lean: async () => mockPatterns.filter(p => (!filter.repoName || p.repoName === filter.repoName) && (!filter.status || p.status === filter.status)),
            limit: () => ({ lean: async () => mockPatterns })
          })
        }),
        countDocuments: async (filter = {}) => mockPatterns.filter(p => !filter.status || p.status === filter.status).length,
        updateOne: async (query, update) => {
          const hit = mockPatterns.find(p => p._id === query._id && p.repoName === query.repoName);
          if (!hit) return { matchedCount: 0 };
          hit.status = update.$set.status;
          return { matchedCount: 1 };
        }
      };
    }
    if (name === '../models/Review') {
      return {
        find: () => ({ sort: () => ({ limit: () => ({ lean: async () => mockReviews }) }) }),
        countDocuments: async () => mockReviews.length,
        create: async () => {}
      };
    }
    if (name === '../models/Settings') {
      const schema = {
        path(field) {
          if (field === 'language') return { enumValues: ['English', 'Hindi', 'Bengali', 'Assamese'] };
          if (field === 'tone') return { enumValues: ['Professional', 'Friendly', 'Strict', 'Typical Boss'] };
        }
      };
      return {
        schema,
        find: () => ({ sort: () => ({ lean: async () => mockSettings }) }),
        findOne: () => ({ lean: async () => null }),
        updateOne: async (query, update) => {
          const existing = mockSettings.find(s => s.repoName === query.repoName);
          if (existing) Object.assign(existing, update.$set);
          else mockSettings.push({ repoName: query.repoName, ...update.$set });
        }
      };
    }
    if (name === '../github') {
      return {
        async getPRDiff() {
          diffCalls++;
          await new Promise(resolve => { releaseDiff = resolve; });
          return '';
        },
        async postComment() {}
      };
    }
    if (name === '../patterns') {
      return {
        async getPatterns() { return [{ pattern: 'camelCase naming', category: 'naming' }]; },
        async saveExtractedPatterns() {}
      };
    }
    if (name === '../ai') {
      return {
        async reviewCode() { return 'ok'; },
        async reviewCodeDetailed(diff, patterns, opts) {
          return {
            review: `Preview(${opts.language}/${opts.tone}): ${patterns.length} rule(s)`,
            diagnostics: {
              model: 'qwen2.5-coder:3b',
              language: opts.language,
              tone: opts.tone,
              verdictType: 'clean',
              candidateStage: { parsed: { findings: [] } },
              verifierStage: { parsed: { findings: [] } },
              findingDecisions: [],
              parsedDiffFiles: { 'a.py': ['return 1'] }
            }
          };
        }
      };
    }
    return originalLoad.call(this, name, parent, ...rest);
  };

  let apiRouter;
  let webhookRouter;
  try {
    delete require.cache[require.resolve('../src/routes/api')];
    delete require.cache[require.resolve('../src/routes/webhook')];
    apiRouter = require('../src/routes/api');
    webhookRouter = require('../src/routes/webhook');
  } finally {
    Module._load = originalLoad;
  }

  // 1. Authenticated read & admin APIs
  delete process.env.CRA_ADMIN_TOKEN;
  assert.equal((await apiRouter.dispatch({ method: 'GET', url: '/stats' })).status, 403);
  assert.equal((await apiRouter.dispatch({ method: 'GET', url: '/patterns' })).status, 403);

  process.env.CRA_ADMIN_TOKEN = 'test-admin-secret';
  assert.equal((await apiRouter.dispatch({ method: 'GET', url: '/stats', headers: { Authorization: 'Bearer wrong' } })).status, 403);

  const authHeaders = { Authorization: 'Bearer test-admin-secret' };
  const statsRes = await apiRouter.dispatch({ method: 'GET', url: '/stats', headers: authHeaders });
  assert.equal(statsRes.status, 200);
  assert.equal(JSON.parse(statsRes.text).suggestedPatterns, 1);

  const putSettings = await apiRouter.dispatch({
    method: 'PUT',
    url: '/admin/settings',
    headers: authHeaders,
    body: { repoName: 'owner/repo', language: 'Hindi', tone: 'Strict' }
  });
  assert.equal(putSettings.status, 204);

  const getSettings = await apiRouter.dispatch({ method: 'GET', url: '/settings', headers: authHeaders });
  assert.equal(JSON.parse(getSettings.text)[0].language, 'Hindi');

  const approveRes = await apiRouter.dispatch({
    method: 'PUT',
    url: '/admin/pattern/64a1b2c3d4e5f60718293a4b',
    headers: authHeaders,
    body: { repoName: 'owner/repo', status: 'approved' }
  });
  assert.equal(approveRes.status, 204);

  const approvedList = await apiRouter.dispatch({ method: 'GET', url: '/patterns?status=approved', headers: authHeaders });
  assert.equal(JSON.parse(approvedList.text).length, 1);

  // 1b. Live diff preview endpoint validation and response
  const unauthPreview = await apiRouter.dispatch({ method: 'POST', url: '/admin/review-preview', body: { diff: 'x' } });
  assert.equal(unauthPreview.status, 403);

  const badDiffPreview = await apiRouter.dispatch({ method: 'POST', url: '/admin/review-preview', headers: authHeaders, body: { diff: '   ' } });
  assert.equal(badDiffPreview.status, 400);

  const badLangPreview = await apiRouter.dispatch({ method: 'POST', url: '/admin/review-preview', headers: authHeaders, body: { diff: '--- a/x.js\n+++ b/x.js', language: 'Klingon' } });
  assert.equal(badLangPreview.status, 400);

  const goodPreview = await apiRouter.dispatch({
    method: 'POST',
    url: '/admin/review-preview',
    headers: authHeaders,
    body: { diff: '--- a/a.py\n+++ b/a.py\n@@ -1 +1 @@\n-return 1\n+return 2', repoName: 'owner/repo', language: 'Assamese', tone: 'Typical Boss', customPattern: 'use guard' }
  });
  assert.equal(goodPreview.status, 200);
  const previewJson = JSON.parse(goodPreview.text);
  assert.equal(previewJson.diagnostics.verdictType, 'clean');
  assert.equal(previewJson.loadedPatterns.length, 2);
  assert.ok(previewJson.review.includes('Assamese/Typical Boss'));

  // 2. Webhook signature + replay + concurrency guard
  process.env.GITHUB_WEBHOOK_SECRET = 'webhook-test-secret';
  const prBody = {
    action: 'opened',
    pull_request: { number: 7 },
    repository: { name: 'repo', owner: { login: 'owner' } }
  };
  const prRaw = Buffer.from(JSON.stringify(prBody));

  const badSig = await webhookRouter.dispatch({
    method: 'POST',
    url: '/',
    headers: { 'x-hub-signature-256': 'sha256=' + '0'.repeat(64), 'x-github-event': 'pull_request', 'x-github-delivery': 'deliv-1' },
    body: prBody,
    rawBody: prRaw
  });
  assert.equal(badSig.status, 401);

  // First valid delivery starts review (do not await background diff completion yet)
  const firstPromise = webhookRouter.dispatch({
    method: 'POST',
    url: '/',
    headers: { 'x-hub-signature-256': signBody(prRaw, 'webhook-test-secret'), 'x-github-event': 'pull_request', 'x-github-delivery': 'deliv-1' },
    body: prBody,
    rawBody: prRaw
  });
  await new Promise(resolve => setTimeout(resolve, 20));
  const first = await firstPromise;
  assert.equal(first.status, 200);
  assert.equal(first.text, 'Received');

  // Replayed delivery ID is rejected as duplicate
  const replay = await webhookRouter.dispatch({
    method: 'POST',
    url: '/',
    headers: { 'x-hub-signature-256': signBody(prRaw, 'webhook-test-secret'), 'x-github-event': 'pull_request', 'x-github-delivery': 'deliv-1' },
    body: prBody,
    rawBody: prRaw
  });
  assert.equal(replay.status, 200);
  assert.equal(replay.text, 'Duplicate delivery ignored');

  // New delivery ID for same in-flight PR is skipped
  const concurrent = await webhookRouter.dispatch({
    method: 'POST',
    url: '/',
    headers: { 'x-hub-signature-256': signBody(prRaw, 'webhook-test-secret'), 'x-github-event': 'pull_request', 'x-github-delivery': 'deliv-2' },
    body: prBody,
    rawBody: prRaw
  });
  assert.equal(concurrent.status, 200);
  assert.equal(concurrent.text, 'Review already in progress');
  assert.equal(diffCalls, 1);

  if (releaseDiff) releaseDiff();
  await new Promise(resolve => setTimeout(resolve, 20));

  // Malformed PR payload returns 400
  const malformedBody = { action: 'opened', pull_request: {}, repository: {} };
  const malformedRaw = Buffer.from(JSON.stringify(malformedBody));
  const malformed = await webhookRouter.dispatch({
    method: 'POST',
    url: '/',
    headers: { 'x-hub-signature-256': signBody(malformedRaw, 'webhook-test-secret'), 'x-github-event': 'pull_request', 'x-github-delivery': 'deliv-3' },
    body: malformedBody,
    rawBody: malformedRaw
  });
  assert.equal(malformed.status, 400);

  console.log('PASS: authenticated read/admin APIs, replay protection, and PR concurrency guard passed.');
}

run().catch(err => { console.error(err); process.exitCode = 1; });
