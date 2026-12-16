const mongoose = require('mongoose');

// One key from an uploaded .env file. There is no "value" field on purpose:
// only the fingerprint (a salted hash made in the browser) is stored.
const entrySchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    fingerprint: { type: String, required: true },
    flags: {
      empty: { type: Boolean, default: false },
      weak: { type: Boolean, default: false },
      localhost: { type: Boolean, default: false },
    },
  },
  { _id: false },
);

const snapshotSchema = new mongoose.Schema(
  {
    environmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Environment',
      required: true,
      index: true,
    },
    entries: { type: [entrySchema], default: [] },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

module.exports = mongoose.model('Snapshot', snapshotSchema);
