// Pure functions: no database, no Express. Easy to read and easy to test.

const SECRET_KEY_PATTERN = /(SECRET|PASSWORD|PASSWD|TOKEN|PRIVATE|KEY)/i;
const PRODUCTION_PATTERN = /^prod/i;

const PENALTY = {
  MISSING: 20,
  SHARED_SECRET: 10,
  LOCALHOST_IN_PRODUCTION: 10,
  WEAK_SECRET: 5,
  EMPTY: 3,
  TYPO: 2,
  UNDECLARED: 2,
};

function isSecretKey(key) {
  return SECRET_KEY_PATTERN.test(key);
}

// Edit distance: how many single-letter edits turn a into b.
// DATABSE_URL -> DATABASE_URL is 1 edit.
function levenshtein(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        previous[j] + 1, // delete
        current[j - 1] + 1, // insert
        previous[j - 1] + cost, // replace
      );
    }
    previous = current;
  }
  return previous[b.length];
}

// Returns the closest candidate within 2 edits, or null.
function findTypo(key, candidates) {
  if (key.length < 4) return null;
  let best = null;
  for (const candidate of candidates) {
    const distance = levenshtein(key.toUpperCase(), candidate.toUpperCase());
    if (distance > 0 && distance <= 2 && (!best || distance < best.distance)) {
      best = { key: candidate, distance };
    }
  }
  return best ? best.key : null;
}

function makeIssue(type, key, severity, message) {
  return { type, key, severity, penalty: PENALTY[type], message };
}

// For every secret key: fingerprint -> names of environments using it.
function buildSecretIndex(environments) {
  const index = new Map();
  for (const env of environments) {
    if (!env.entries) continue;
    for (const entry of env.entries) {
      if (entry.flags?.empty || !isSecretKey(entry.key)) continue;
      const byFingerprint = index.get(entry.key) || new Map();
      const names = byFingerprint.get(entry.fingerprint) || [];
      names.push(env.name);
      byFingerprint.set(entry.fingerprint, names);
      index.set(entry.key, byFingerprint);
    }
  }
  return index;
}

// Checks one key that IS present in an environment.
function checkPresentEntry({ entry, env, required, contractActive, typoOf, secretIndex }) {
  const issues = [];
  const { key, flags = {} } = entry;

  if (flags.empty) {
    issues.push(
      makeIssue('EMPTY', key, required ? 'error' : 'warning', `${key} is set but empty`),
    );
  } else {
    if (isSecretKey(key)) {
      const sharedWith = (secretIndex.get(key)?.get(entry.fingerprint) || []).filter(
        (name) => name !== env.name,
      );
      if (sharedWith.length > 0) {
        issues.push(
          makeIssue(
            'SHARED_SECRET',
            key,
            'error',
            `${key} has the same value as in ${sharedWith.join(', ')}`,
          ),
        );
      }
      if (flags.weak) {
        issues.push(
          makeIssue('WEAK_SECRET', key, 'warning', `${key} looks weak or like a placeholder`),
        );
      }
    }
    if (flags.localhost && PRODUCTION_PATTERN.test(env.name)) {
      issues.push(
        makeIssue(
          'LOCALHOST_IN_PRODUCTION',
          key,
          'error',
          `${key} points to localhost in ${env.name}`,
        ),
      );
    }
  }

  if (contractActive && !required) {
    issues.push(
      typoOf
        ? makeIssue('TYPO', key, 'warning', `${key} is not in the contract. Did you mean ${typoOf}?`)
        : makeIssue('UNDECLARED', key, 'warning', `${key} is not in the contract (.env.example)`),
    );
  }
  return issues;
}

/**
 * Compares the latest snapshot of every environment against the contract.
 * input: { contractKeys: string[], environments: [{ id, name, snapshotAt, entries | null }] }
 */
function computeDrift({ contractKeys = [], environments = [] }) {
  const contractSet = new Set(contractKeys);
  const contractActive = contractSet.size > 0;
  const secretIndex = buildSecretIndex(environments);

  const extraKeys = new Set();
  for (const env of environments) {
    for (const entry of env.entries || []) {
      if (!contractSet.has(entry.key)) extraKeys.add(entry.key);
    }
  }
  const keys = [...contractKeys, ...[...extraKeys].sort()];

  const matrix = keys.map((key) => ({ key, required: contractSet.has(key), cells: {} }));
  const rowByKey = new Map(matrix.map((row) => [row.key, row]));
  const results = [];

  for (const env of environments) {
    if (!env.entries) {
      for (const row of matrix) row.cells[env.name] = { status: 'NO_SNAPSHOT', notes: [] };
      results.push({ id: env.id, name: env.name, hasSnapshot: false, snapshotAt: null, score: null, issues: [] });
      continue;
    }

    const entryByKey = new Map(env.entries.map((entry) => [entry.key, entry]));
    const missingKeys = contractKeys.filter((key) => !entryByKey.has(key));

    // Pair each unknown key with a missing contract key it probably meant.
    const typoOf = new Map(); // DATABSE_URL -> DATABASE_URL
    const typoFor = new Map(); // DATABASE_URL -> DATABSE_URL
    if (contractActive) {
      for (const entry of env.entries) {
        if (contractSet.has(entry.key)) continue;
        const suggestion = findTypo(entry.key, missingKeys);
        if (suggestion && !typoFor.has(suggestion)) {
          typoOf.set(entry.key, suggestion);
          typoFor.set(suggestion, entry.key);
        }
      }
    }

    const issues = [];
    for (const key of keys) {
      const entry = entryByKey.get(key);
      const required = contractSet.has(key);
      let cellIssues = [];

      if (!entry && required) {
        const hint = typoFor.has(key) ? ` (found ${typoFor.get(key)}, a possible typo)` : '';
        cellIssues = [makeIssue('MISSING', key, 'error', `${key} is missing${hint}`)];
      } else if (entry) {
        cellIssues = checkPresentEntry({
          entry,
          env,
          required,
          contractActive,
          typoOf: typoOf.get(key),
          secretIndex,
        });
      }

      issues.push(...cellIssues);
      let status = 'ABSENT';
      if (entry) status = 'OK';
      if (cellIssues.length > 0) status = cellIssues[0].type;
      rowByKey.get(key).cells[env.name] = {
        status,
        notes: cellIssues.map((issue) => issue.message),
      };
    }

    const totalPenalty = issues.reduce((sum, issue) => sum + issue.penalty, 0);
    results.push({
      id: env.id,
      name: env.name,
      hasSnapshot: true,
      snapshotAt: env.snapshotAt || null,
      score: Math.max(0, 100 - totalPenalty),
      issues,
    });
  }

  return { contractKeys, keys, environments: results, matrix };
}

module.exports = { computeDrift, levenshtein, findTypo, isSecretKey, PENALTY };
