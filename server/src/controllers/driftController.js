const Environment = require('../models/Environment');
const AppError = require('../utils/AppError');
const { computeDrift } = require('../services/drift');
const { findProjectOr404, latestSnapshot } = require('../services/lookup');

// Loads the project + latest snapshot of each environment, then runs drift.js.
async function buildReport(projectId) {
  const project = await findProjectOr404(projectId);
  const environments = await Environment.find({ projectId: project.id }).sort({ createdAt: 1 });

  const envInputs = await Promise.all(
    environments.map(async (env) => {
      const snapshot = await latestSnapshot(env.id);
      return {
        id: env.id,
        name: env.name,
        snapshotAt: snapshot ? snapshot.createdAt : null,
        entries: snapshot ? snapshot.entries.map((e) => e.toObject()) : null,
      };
    }),
  );

  return computeDrift({ contractKeys: project.contractKeys, environments: envInputs });
}

async function getDrift(req, res) {
  const report = await buildReport(req.valid.params.id);
  res.json(report);
}

// The deploy gate. CI calls this before deploying:
// 200 = safe to deploy, 422 = blocking problems found.
async function checkDeploy(req, res) {
  const report = await buildReport(req.valid.params.id);
  const envName = req.valid.query.env;
  const target = report.environments.find((env) => env.name === envName);

  if (!target) {
    throw new AppError(404, `No environment named "${envName}" in this project`);
  }

  if (!target.hasSnapshot) {
    return res.status(422).json({
      ready: false,
      environment: envName,
      score: 0,
      errors: [{ type: 'NO_SNAPSHOT', message: `No .env snapshot uploaded for ${envName} yet` }],
      warnings: [],
    });
  }

  const errors = target.issues.filter((issue) => issue.severity === 'error');
  const warnings = target.issues.filter((issue) => issue.severity === 'warning');
  const ready = errors.length === 0;

  res.status(ready ? 200 : 422).json({
    ready,
    environment: envName,
    score: target.score,
    errors,
    warnings,
  });
}

module.exports = { getDrift, checkDeploy };
