const Project = require('../models/Project');
const Environment = require('../models/Environment');
const Snapshot = require('../models/Snapshot');
const { findProjectOr404, latestSnapshot } = require('../services/lookup');

async function listProjects(req, res) {
  const projects = await Project.find().sort({ createdAt: -1 });
  res.json(
    projects.map((p) => ({
      id: p.id,
      name: p.name,
      contractKeyCount: p.contractKeys.length,
      createdAt: p.createdAt,
    })),
  );
}

async function createProject(req, res) {
  const project = await Project.create(req.valid.body);
  res.status(201).json({
    id: project.id,
    name: project.name,
    salt: project.salt,
    contractKeys: project.contractKeys,
    createdAt: project.createdAt,
  });
}

async function getProject(req, res) {
  const project = await findProjectOr404(req.valid.params.id);
  const environments = await Environment.find({ projectId: project.id }).sort({ createdAt: 1 });

  const envSummaries = await Promise.all(
    environments.map(async (env) => {
      const snapshot = await latestSnapshot(env.id);
      return {
        id: env.id,
        name: env.name,
        lastSnapshotAt: snapshot ? snapshot.createdAt : null,
        keyCount: snapshot ? snapshot.entries.length : 0,
      };
    }),
  );

  res.json({
    id: project.id,
    name: project.name,
    salt: project.salt,
    contractKeys: project.contractKeys,
    createdAt: project.createdAt,
    environments: envSummaries,
  });
}

async function updateContract(req, res) {
  const project = await findProjectOr404(req.valid.params.id);
  project.contractKeys = req.valid.body.contractKeys;
  await project.save();
  res.json({ id: project.id, contractKeys: project.contractKeys });
}

async function deleteProject(req, res) {
  const project = await findProjectOr404(req.valid.params.id);
  const environments = await Environment.find({ projectId: project.id }).select('_id');
  const environmentIds = environments.map((env) => env._id);

  await Snapshot.deleteMany({ environmentId: { $in: environmentIds } });
  await Environment.deleteMany({ projectId: project.id });
  await project.deleteOne();
  res.status(204).end();
}

module.exports = { listProjects, createProject, getProject, updateContract, deleteProject };
