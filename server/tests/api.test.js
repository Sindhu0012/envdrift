const crypto = require('crypto');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');

let mongo;

beforeAll(async () => {
  // Slow laptops can take more than the default 10s to start MongoDB.
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  await mongoose.connect(mongo.getUri());
}, 120000);

afterEach(async () => {
  if (!mongoose.connection.db) return;
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

const fingerprint = (value) => crypto.createHash('sha256').update(value).digest('hex');
const entries = (obj) => Object.entries(obj).map(([key, value]) => ({ key, fingerprint: fingerprint(value) }));

async function setupProject(contractKeys = ['DATABASE_URL', 'JWT_SECRET', 'REDIS_URL']) {
  const project = await request(app).post('/api/projects').send({ name: 'Shop API', contractKeys });
  const staging = await request(app).post(`/api/projects/${project.body.id}/environments`).send({ name: 'staging' });
  const production = await request(app).post(`/api/projects/${project.body.id}/environments`).send({ name: 'Production' });
  return { projectId: project.body.id, stagingId: staging.body.id, productionId: production.body.id };
}

const upload = (projectId, envId, body) =>
  request(app).post(`/api/projects/${projectId}/environments/${envId}/snapshots`).send(body);

describe('health and routing', () => {
  test('GET /api/health reports database status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'connected' });
  });

  test('responses include security headers', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
  });

  test('unknown routes return a JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/Route not found/);
  });

  test('broken JSON returns 400', async () => {
    const res = await request(app)
      .post('/api/projects')
      .set('Content-Type', 'application/json')
      .send('{"name": ');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Request body is not valid JSON');
  });
});

describe('projects', () => {
  test('creates a project with a salt and lists it', async () => {
    const created = await request(app).post('/api/projects').send({ name: 'Shop API', contractKeys: ['PORT'] });
    expect(created.status).toBe(201);
    expect(created.body.salt).toMatch(/^[a-f0-9]{32}$/);

    const list = await request(app).get('/api/projects');
    expect(list.body).toHaveLength(1);
    expect(list.body[0]).toMatchObject({ name: 'Shop API', contractKeyCount: 1 });
  });

  test('rejects a missing name and invalid key names', async () => {
    const res = await request(app).post('/api/projects').send({ contractKeys: ['1BAD'] });
    expect(res.status).toBe(400);
    const fields = res.body.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['body.name', 'body.contractKeys.0']));
  });

  test('invalid id gives 400, unknown id gives 404', async () => {
    expect((await request(app).get('/api/projects/not-an-id')).status).toBe(400);
    const unknown = new mongoose.Types.ObjectId().toString();
    expect((await request(app).get(`/api/projects/${unknown}`)).status).toBe(404);
  });

  test('delete removes the project and its environments', async () => {
    const { projectId } = await setupProject();
    expect((await request(app).delete(`/api/projects/${projectId}`)).status).toBe(204);
    expect((await request(app).get(`/api/projects/${projectId}`)).status).toBe(404);
  });
});

describe('environments', () => {
  test('names are normalised to lowercase and must be unique', async () => {
    const { projectId } = await setupProject();
    const project = await request(app).get(`/api/projects/${projectId}`);
    expect(project.body.environments.map((e) => e.name)).toEqual(['staging', 'production']);

    const dup = await request(app).post(`/api/projects/${projectId}/environments`).send({ name: 'PRODUCTION' });
    expect(dup.status).toBe(409);
  });
});

describe('snapshots never accept secret values', () => {
  test('a request containing a real "value" field is rejected', async () => {
    const { projectId, productionId } = await setupProject();
    const res = await upload(projectId, productionId, {
      entries: [{ key: 'JWT_SECRET', fingerprint: fingerprint('x'), value: 'super-secret' }],
    });
    expect(res.status).toBe(400);
  });

  test('a plain password in the fingerprint field is rejected', async () => {
    const { projectId, productionId } = await setupProject();
    const res = await upload(projectId, productionId, {
      entries: [{ key: 'JWT_SECRET', fingerprint: 'hunter2' }],
    });
    expect(res.status).toBe(400);
    expect(res.body.details[0].message).toMatch(/64-character/);
  });

  test('duplicate keys in one upload are rejected', async () => {
    const { projectId, productionId } = await setupProject();
    const res = await upload(projectId, productionId, {
      entries: [...entries({ PORT: '1' }), ...entries({ PORT: '2' })],
    });
    expect(res.status).toBe(400);
  });

  test('stores a valid snapshot and returns history newest first', async () => {
    const { projectId, productionId } = await setupProject();
    await upload(projectId, productionId, { entries: entries({ PORT: '1' }) });
    await upload(projectId, productionId, { entries: entries({ PORT: '2', HOST: 'x' }) });

    const history = await request(app).get(`/api/projects/${projectId}/environments/${productionId}/snapshots`);
    expect(history.status).toBe(200);
    expect(history.body.map((s) => s.keyCount)).toEqual([2, 1]);
  });
});

describe('deploy gate: GET /check', () => {
  test('blocks with 422 when keys are missing, passes with 200 once fixed', async () => {
    const { projectId, productionId } = await setupProject();

    await upload(projectId, productionId, {
      entries: entries({ DATABSE_URL: 'postgres://db', JWT_SECRET: 'prod-secret-123' }),
    });
    const blocked = await request(app).get(`/api/projects/${projectId}/check?env=production`);
    expect(blocked.status).toBe(422);
    expect(blocked.body.ready).toBe(false);
    expect(blocked.body.errors.map((e) => e.key)).toEqual(expect.arrayContaining(['DATABASE_URL', 'REDIS_URL']));

    await upload(projectId, productionId, {
      entries: entries({ DATABASE_URL: 'postgres://db', JWT_SECRET: 'prod-secret-123', REDIS_URL: 'redis://cache' }),
    });
    const ready = await request(app).get(`/api/projects/${projectId}/check?env=production`);
    expect(ready.status).toBe(200);
    expect(ready.body).toMatchObject({ ready: true, score: 100, errors: [] });
  });

  test('blocks when staging and production share a secret', async () => {
    const { projectId, stagingId, productionId } = await setupProject();
    const shared = { DATABASE_URL: 'db', JWT_SECRET: 'same-secret', REDIS_URL: 'r' };
    await upload(projectId, stagingId, { entries: entries({ ...shared, DATABASE_URL: 'staging-db' }) });
    await upload(projectId, productionId, { entries: entries(shared) });

    const res = await request(app).get(`/api/projects/${projectId}/check?env=production`);
    expect(res.status).toBe(422);
    expect(res.body.errors[0]).toMatchObject({ type: 'SHARED_SECRET', key: 'JWT_SECRET' });
  });

  test('returns 422 when nothing has been uploaded and 404 for unknown environments', async () => {
    const { projectId } = await setupProject();
    const empty = await request(app).get(`/api/projects/${projectId}/check?env=production`);
    expect(empty.status).toBe(422);
    expect(empty.body.errors[0].type).toBe('NO_SNAPSHOT');

    const unknown = await request(app).get(`/api/projects/${projectId}/check?env=qa`);
    expect(unknown.status).toBe(404);
  });

  test('requires the env query parameter', async () => {
    const { projectId } = await setupProject();
    const res = await request(app).get(`/api/projects/${projectId}/check`);
    expect(res.status).toBe(400);
  });
});
