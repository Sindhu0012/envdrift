const Environment = require('../models/Environment');
const AppError = require('../utils/AppError');
const { findProjectOr404 } = require('../services/lookup');

async function createEnvironment(req, res) {
  const project = await findProjectOr404(req.valid.params.id);
  const { name } = req.valid.body;

  const exists = await Environment.exists({ projectId: project.id, name });
  if (exists) {
    throw new AppError(409, `Environment "${name}" already exists in this project`);
  }

  const environment = await Environment.create({ projectId: project.id, name });
  res.status(201).json({ id: environment.id, name: environment.name, createdAt: environment.createdAt });
}

module.exports = { createEnvironment };
