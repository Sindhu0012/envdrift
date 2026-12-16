const Snapshot = require('../models/Snapshot');
const { findProjectOr404, findEnvironmentOr404 } = require('../services/lookup');

function toSnapshotResponse(snapshot) {
  return {
    id: snapshot.id,
    environmentId: snapshot.environmentId,
    keyCount: snapshot.entries.length,
    entries: snapshot.entries,
    createdAt: snapshot.createdAt,
  };
}

async function createSnapshot(req, res) {
  const { id, envId } = req.valid.params;
  await findProjectOr404(id);
  const environment = await findEnvironmentOr404(id, envId);

  const snapshot = await Snapshot.create({
    environmentId: environment.id,
    entries: req.valid.body.entries,
  });
  res.status(201).json(toSnapshotResponse(snapshot));
}

async function listSnapshots(req, res) {
  const { id, envId } = req.valid.params;
  await findProjectOr404(id);
  const environment = await findEnvironmentOr404(id, envId);

  const snapshots = await Snapshot.find({ environmentId: environment.id })
    .sort({ createdAt: -1, _id: -1 })
    .limit(20);
  res.json(snapshots.map(toSnapshotResponse));
}

module.exports = { createSnapshot, listSnapshots };
