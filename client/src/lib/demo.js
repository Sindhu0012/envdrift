import { api } from '../api/client.js';
import { parseEnv } from './parseEnv.js';
import { buildSnapshot } from './buildSnapshot.js';

// A realistic project with the mistakes EnvDrift is built to catch.
// All values below are fake.

export const DEMO_PREFIX = 'Demo: ';

export const DEMO_CONTRACT = `# .env.example for Shop API
PORT=
NODE_ENV=
DATABASE_URL=
REDIS_URL=
API_BASE_URL=
JWT_SECRET=
STRIPE_SECRET_KEY=
SENTRY_DSN=
`;

export const DEMO_ENVIRONMENTS = {
  development: `PORT=5000
NODE_ENV=development
DATABASE_URL=postgres://dev:dev@localhost:5432/shop
REDIS_URL=redis://localhost:6379
API_BASE_URL=http://localhost:5000
JWT_SECRET=dev-only-jwt-secret-7d1f3a
STRIPE_SECRET_KEY=sk_test_51Hdemo0000000000000000
SENTRY_DSN=
`,
  staging: `PORT=8080
NODE_ENV=staging
DATABASE_URL=postgres://shop:stg-pass@staging-db.internal:5432/shop
REDIS_URL=redis://staging-cache.internal:6379
API_BASE_URL=https://staging.shop.example.com
JWT_SECRET=9f2a-shared-jwt-secret-between-envs-41c7
STRIPE_SECRET_KEY=sk_test_51Hstaging000000000000
SENTRY_DSN=https://abc123@o11.ingest.sentry.io/42
OLD_FEATURE_FLAG=true
`,
  production: `PORT=8080
NODE_ENV=production
# typo below: DATABSE_URL instead of DATABASE_URL
DATABSE_URL=postgres://shop:prod-pass@prod-db.internal:5432/shop
API_BASE_URL=http://localhost:3000
JWT_SECRET=9f2a-shared-jwt-secret-between-envs-41c7
STRIPE_SECRET_KEY=changeme
SENTRY_DSN=https://abc123@o11.ingest.sentry.io/42
`,
};

export const DEMO_FIXED_PRODUCTION = `PORT=8080
NODE_ENV=production
DATABASE_URL=postgres://shop:prod-pass@prod-db.internal:5432/shop
REDIS_URL=redis://prod-cache.internal:6379
API_BASE_URL=https://shop.example.com
JWT_SECRET=prod-only-jwt-secret-a83b55e01c9d
STRIPE_SECRET_KEY=sk_live_51Hprod0000000000000000
SENTRY_DSN=https://abc123@o11.ingest.sentry.io/42
`;

export function isDemoProject(project) {
  return project.name.startsWith(DEMO_PREFIX);
}

// Uses the same public API and the same browser fingerprinting as a real user.
export async function seedDemoProject() {
  const contractKeys = parseEnv(DEMO_CONTRACT).entries.map((entry) => entry.key);
  const project = await api.createProject({ name: `${DEMO_PREFIX}Shop API`, contractKeys });

  for (const [name, text] of Object.entries(DEMO_ENVIRONMENTS)) {
    const environment = await api.createEnvironment(project.id, name);
    const { entries } = await buildSnapshot(text, project.salt);
    await api.uploadSnapshot(project.id, environment.id, entries);
  }
  return project.id;
}
