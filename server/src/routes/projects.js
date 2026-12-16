const express = require('express');
const validate = require('../middleware/validate');
const schemas = require('../validation/schemas');
const projects = require('../controllers/projectController');
const environments = require('../controllers/environmentController');
const snapshots = require('../controllers/snapshotController');
const drift = require('../controllers/driftController');

const router = express.Router();
const byProject = { params: schemas.projectParams };
const byEnvironment = { params: schemas.environmentParams };

router.get('/', projects.listProjects);
router.post('/', validate({ body: schemas.createProjectBody }), projects.createProject);
router.get('/:id', validate(byProject), projects.getProject);
router.delete('/:id', validate(byProject), projects.deleteProject);
router.put(
  '/:id/contract',
  validate({ ...byProject, body: schemas.updateContractBody }),
  projects.updateContract,
);

router.post(
  '/:id/environments',
  validate({ ...byProject, body: schemas.createEnvironmentBody }),
  environments.createEnvironment,
);

router.post(
  '/:id/environments/:envId/snapshots',
  validate({ ...byEnvironment, body: schemas.createSnapshotBody }),
  snapshots.createSnapshot,
);
router.get('/:id/environments/:envId/snapshots', validate(byEnvironment), snapshots.listSnapshots);

router.get('/:id/drift', validate(byProject), drift.getDrift);
router.get('/:id/check', validate({ ...byProject, query: schemas.checkQuery }), drift.checkDeploy);

module.exports = router;
