const Project = require('../models/Project');
const Environment = require('../models/Environment');
const Snapshot = require('../models/Snapshot');
const AppError = require('../utils/AppError');

async function findProjectOr404(projectId) {
  const project = await Project.findById(projectId);
  if (!project) {
    throw new AppError(404, 'Project not found');
  }
  return project;
}

async function findEnvironmentOr404(projectId, environmentId) {
  const environment = await Environment.findOne({ _id: environmentId, projectId });
  if (!environment) {
    throw new AppError(404, 'Environment not found in this project');
  }
  return environment;
}

function latestSnapshot(environmentId) {
  return Snapshot.findOne({ environmentId }).sort({ createdAt: -1, _id: -1 });
}

module.exports = { findProjectOr404, findEnvironmentOr404, latestSnapshot };
