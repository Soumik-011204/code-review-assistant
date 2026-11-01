const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  repoName: { type: String, required: true },
  prNumber: { type: Number, required: true },
  reviewText: { type: String, required: true },
}, { timestamps: true }); // adds createdAt and updatedAt automatically

module.exports = mongoose.model('Review', reviewSchema);
