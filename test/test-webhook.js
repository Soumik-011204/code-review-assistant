require('dotenv').config();
const crypto = require('crypto');
const http = require('http');

const PORT = process.env.PORT || 3000;
const SECRET = process.env.GITHUB_WEBHOOK_SECRET || 'choose_any_random_long_string_here';

const mockPRPayload = {
  action: 'opened',
  pull_request: {
    number: 42,
    title: 'Add authentication middleware',
  },
  repository: {
    name: 'spms-backend',
    owner: {
      login: 'Soumik-011204',
    },
  },
};

const payloadString = JSON.stringify(mockPRPayload);

// Compute HMAC-SHA256 signature
const hmac = crypto.createHmac('sha256', SECRET);
const signature = 'sha256=' + hmac.update(payloadString).digest('hex');

const options = {
  hostname: 'localhost',
  port: PORT,
  path: '/webhook/github',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payloadString),
    'x-hub-signature-256': signature,
    'x-github-event': 'pull_request',
  },
};

console.log(`📡 Sending simulated Pull Request webhook to http://localhost:${PORT}/webhook/github ...`);

const req = http.request(options, (res) => {
  let data = '';
  res.on('data', (chunk) => {
    data += chunk;
  });
  res.on('end', () => {
    console.log(`[HTTP ${res.statusCode}] Response:`, data);
    if (res.statusCode === 200) {
      console.log(' Webhook endpoint accepted mock PR event successfully!');
    } else {
      process.exitCode = 1;
      console.error(' Webhook failed with status', res.statusCode);
    }
  });
});

req.on('error', (err) => {
  process.exitCode = 1;
  console.error('[X] Connection error:', err.message);
  console.log('👉 Make sure the CRA server is running with "npm run dev" in another terminal before running this test.');
});

req.write(payloadString);
req.end();
