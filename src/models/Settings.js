const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  repoName: { type: String, required: true, unique: true },
  language: { type: String, enum: ['English', 'Hindi', 'Bengali', 'Assamese'], default: 'English' },
  tone: { type: String, enum: ['Professional', 'Friendly', 'Strict', 'Typical Boss'], default: 'Professional' }
});
module.exports = mongoose.model('Settings', schema);
