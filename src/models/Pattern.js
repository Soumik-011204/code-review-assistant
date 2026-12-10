const mongoose = require('mongoose');

const patternSchema = new mongoose.Schema({
  repoName: { type: String, required: true },
  pattern: { type: String, required: true },
  category: { type: String, default: 'general' },
  status: { type: String, enum: ['suggested', 'approved', 'rejected', 'deprecated'], default: 'suggested' },
  frequency: { type: Number, default: 1 },
  lastSeen: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Pattern', patternSchema);

