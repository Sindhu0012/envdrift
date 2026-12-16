const crypto = require('crypto');
const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    // Random per-project salt. The browser mixes it into every fingerprint,
    // so the same value gives different fingerprints in different projects.
    salt: {
      type: String,
      default: () => crypto.randomBytes(16).toString('hex'),
    },
    // The "contract": keys every environment must have (from .env.example).
    contractKeys: { type: [String], default: [] },
  },
  { timestamps: true },
);

module.exports = mongoose.model('Project', projectSchema);
