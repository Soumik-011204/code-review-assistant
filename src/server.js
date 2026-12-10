require('dotenv').config();
const express = require('express');
const path = require('path');
const connectDB = require('./db');
const webhookRoutes = require('./routes/webhook');
const apiRoutes = require('./routes/api');

const app = express();

// Parse JSON with explicit size limit and preserve rawBody buffer for GitHub signature verification
app.use(express.json({
  limit: '1mb',
  verify: (req, res, buf) => {
    req.rawBody = buf;
  }
}));

app.use((err, req, res, next) => {
  if (err && err.type === 'entity.too.large') {
    return res.status(413).send('Payload too large');
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).send('Invalid JSON payload');
  }
  next(err);
});

// Serve static dashboard files from public/
app.use(express.static(path.join(__dirname, '..', 'public')));

// Mount routes
app.use('/webhook/github', webhookRoutes);
app.use('/webhook', webhookRoutes);
app.use('/api', apiRoutes);

// Health check endpoint
app.get('/', (req, res) => {
  res.send('<h3>🚀 Code Review Assistant (CRA) Server is Running.</h3><p>Visit <a href="/dashboard.html">/dashboard.html</a> to view learned conventions and reviews.</p>');
});

const PORT = process.env.PORT || 3000;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`[OK] Server running on http://localhost:${PORT}`);
    console.log(`[OK] Dashboard available at http://localhost:${PORT}/dashboard.html`);
  });
}).catch(err => {
  console.error('[X] Failed to initialize server:', err.message);
});
