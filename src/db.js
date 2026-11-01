const mongoose = require('mongoose');

async function connectDB() {
  const uri = process.env.MONGODB_URI;

  if (!uri || uri.includes('<username>') || uri.includes('<password>')) {
    console.warn('[!] MONGODB_URI is not configured in .env. Please update with your MongoDB Atlas credentials.');
    return;
  }

  try {
    await mongoose.connect(uri);
    console.log('[OK] MongoDB connected');
  } catch (err) {
    console.error('[X] MongoDB connection failed:', err.message);
    process.exit(1);
  }
}

module.exports = connectDB;
