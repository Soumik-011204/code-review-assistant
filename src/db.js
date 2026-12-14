const mongoose = require('mongoose');

async function connectDB() {
  const uri = process.env.MONGODB_URI;

  if (!uri || uri.includes('<username>') || uri.includes('<password>')) {
    console.warn('[!] MONGODB_URI is not configured in .env. Please update with your MongoDB Atlas credentials.');
    return;
  }

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    console.log('[OK] MongoDB connected');
  } catch (err) {
    console.error('[X] MongoDB connection failed:', err.message);
    console.warn('[!] Continuing in degraded mode without MongoDB persistence (dashboard preview and live AI reviews remain active).');
  }
}

module.exports = connectDB;
