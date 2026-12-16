const { computeDrift, levenshtein, findTypo, isSecretKey } = require('../src/services/drift');

const fp = (ch) => ch.repeat(64); // fake fingerprints: 'aaaa...', 'bbbb...'
const entry = (key, fingerprint, flags = {}) => ({ key, fingerprint, flags });

describe('levenshtein', () => {
  test('counts single-letter edits', () => {
    expect(levenshtein('DATABSE_URL', 'DATABASE_URL')).toBe(1);
    expect(levenshtein('PORT', 'PORT')).toBe(0);
    expect(levenshtein('', 'ABC')).toBe(3);
  });
});

describe('findTypo', () => {
  test('suggests the closest key within 2 edits', () => {
    expect(findTypo('DATABSE_URL', ['DATABASE_URL', 'REDIS_URL'])).toBe('DATABASE_URL');
  });
  test('returns null when nothing is close', () => {
    expect(findTypo('SENTRY_DSN', ['DATABASE_URL'])).toBeNull();
  });
  test('ignores very short keys to avoid false matches', () => {
    expect(findTypo('DB', ['DBX'])).toBeNull();
  });
});

describe('isSecretKey', () => {
  test('detects secret-looking names', () => {
    expect(isSecretKey('JWT_SECRET')).toBe(true);
    expect(isSecretKey('STRIPE_API_KEY')).toBe(true);
    expect(isSecretKey('PORT')).toBe(false);
  });
});

describe('computeDrift', () => {
  const contractKeys = ['DATABASE_URL', 'JWT_SECRET', 'REDIS_URL'];

  test('a complete, clean environment scores 100', () => {
    const report = computeDrift({
      contractKeys,
      environments: [
        {
          id: '1',
          name: 'production',
          entries: [entry('DATABASE_URL', fp('a')), entry('JWT_SECRET', fp('b')), entry('REDIS_URL', fp('c'))],
        },
      ],
    });
    const prod = report.environments[0];
    expect(prod.score).toBe(100);
    expect(prod.issues).toHaveLength(0);
    expect(report.matrix.every((row) => row.cells.production.status === 'OK')).toBe(true);
  });

  test('flags missing keys and links them to a likely typo', () => {
    const report = computeDrift({
      contractKeys,
      environments: [
        {
          id: '1',
          name: 'production',
          entries: [entry('DATABSE_URL', fp('a')), entry('JWT_SECRET', fp('b'))],
        },
      ],
    });
    const types = report.environments[0].issues.map((i) => `${i.type}:${i.key}`);
    expect(types).toEqual(
      expect.arrayContaining(['MISSING:DATABASE_URL', 'MISSING:REDIS_URL', 'TYPO:DATABSE_URL']),
    );
    const missingDb = report.environments[0].issues.find((i) => i.key === 'DATABASE_URL');
    expect(missingDb.message).toContain('DATABSE_URL');
    // 2 missing (-40) + 1 typo (-2)
    expect(report.environments[0].score).toBe(58);
  });

  test('detects the same secret shared between environments', () => {
    const report = computeDrift({
      contractKeys,
      environments: [
        { id: '1', name: 'staging', entries: [entry('DATABASE_URL', fp('a')), entry('JWT_SECRET', fp('s')), entry('REDIS_URL', fp('c'))] },
        { id: '2', name: 'production', entries: [entry('DATABASE_URL', fp('d')), entry('JWT_SECRET', fp('s')), entry('REDIS_URL', fp('e'))] },
      ],
    });
    const prodIssues = report.environments[1].issues;
    expect(prodIssues).toHaveLength(1);
    expect(prodIssues[0].type).toBe('SHARED_SECRET');
    expect(prodIssues[0].message).toContain('staging');
  });

  test('different non-secret values across environments are normal, not an issue', () => {
    const report = computeDrift({
      contractKeys: ['DATABASE_URL'],
      environments: [
        { id: '1', name: 'staging', entries: [entry('DATABASE_URL', fp('a'))] },
        { id: '2', name: 'production', entries: [entry('DATABASE_URL', fp('a'))] },
      ],
    });
    // DATABASE_URL is not a secret-looking key, so sharing it is not flagged.
    expect(report.environments[1].issues).toHaveLength(0);
  });

  test('localhost only matters in production', () => {
    const envs = (name) => [
      { id: '1', name, entries: [entry('DATABASE_URL', fp('a'), { localhost: true })] },
    ];
    expect(computeDrift({ contractKeys: ['DATABASE_URL'], environments: envs('development') }).environments[0].issues).toHaveLength(0);
    const prod = computeDrift({ contractKeys: ['DATABASE_URL'], environments: envs('production') }).environments[0];
    expect(prod.issues[0].type).toBe('LOCALHOST_IN_PRODUCTION');
    expect(prod.score).toBe(90);
  });

  test('empty required keys are errors, weak secrets are warnings', () => {
    const report = computeDrift({
      contractKeys: ['DATABASE_URL', 'JWT_SECRET'],
      environments: [
        {
          id: '1',
          name: 'production',
          entries: [entry('DATABASE_URL', fp('a'), { empty: true }), entry('JWT_SECRET', fp('b'), { weak: true })],
        },
      ],
    });
    const issues = report.environments[0].issues;
    expect(issues.find((i) => i.type === 'EMPTY').severity).toBe('error');
    expect(issues.find((i) => i.type === 'WEAK_SECRET').severity).toBe('warning');
    expect(report.environments[0].score).toBe(92);
  });

  test('keys not in the contract are reported as undeclared', () => {
    const report = computeDrift({
      contractKeys: ['DATABASE_URL'],
      environments: [{ id: '1', name: 'staging', entries: [entry('DATABASE_URL', fp('a')), entry('OLD_FEATURE_FLAG', fp('b'))] }],
    });
    const row = report.matrix.find((r) => r.key === 'OLD_FEATURE_FLAG');
    expect(row.required).toBe(false);
    expect(row.cells.staging.status).toBe('UNDECLARED');
  });

  test('environments without a snapshot are marked, not scored', () => {
    const report = computeDrift({
      contractKeys: ['DATABASE_URL'],
      environments: [{ id: '1', name: 'staging', entries: null }],
    });
    expect(report.environments[0]).toMatchObject({ hasSnapshot: false, score: null });
    expect(report.matrix[0].cells.staging.status).toBe('NO_SNAPSHOT');
  });
});
