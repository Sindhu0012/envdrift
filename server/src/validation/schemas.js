const { z } = require('zod');

const KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;
const FINGERPRINT_PATTERN = /^[a-f0-9]{64}$/;
const MAX_KEYS = 300;

const envKey = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(KEY_PATTERN, 'Keys may only use letters, numbers and _, and cannot start with a number');

const uniqueKeyList = z
  .array(envKey)
  .max(MAX_KEYS)
  .refine((keys) => new Set(keys).size === keys.length, 'Keys must be unique');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

const projectParams = z.object({ id: objectId });
const environmentParams = z.object({ id: objectId, envId: objectId });

const createProjectBody = z.strictObject({
  name: z.string().trim().min(1, 'Project name is required').max(60),
  contractKeys: uniqueKeyList.default([]),
});

const updateContractBody = z.strictObject({
  contractKeys: uniqueKeyList,
});

const createEnvironmentBody = z.strictObject({
  name: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{1,30}$/, 'Use 1-30 lowercase letters, numbers or -, e.g. production'),
});

// strictObject rejects unknown fields, so a request that sends a real
// "value" field is refused: the server only ever accepts fingerprints.
const snapshotEntry = z.strictObject({
  key: envKey,
  fingerprint: z
    .string()
    .regex(FINGERPRINT_PATTERN, 'fingerprint must be a 64-character SHA-256 hex string'),
  flags: z
    .strictObject({
      empty: z.boolean().default(false),
      weak: z.boolean().default(false),
      localhost: z.boolean().default(false),
    })
    .default({ empty: false, weak: false, localhost: false }),
});

const createSnapshotBody = z.strictObject({
  entries: z
    .array(snapshotEntry)
    .min(1, 'Upload at least one key')
    .max(MAX_KEYS)
    .refine(
      (entries) => new Set(entries.map((e) => e.key)).size === entries.length,
      'Each key may appear only once',
    ),
});

const checkQuery = z.object({
  env: z.string().trim().toLowerCase().min(1, 'Add ?env=<environment name>'),
});

module.exports = {
  projectParams,
  environmentParams,
  createProjectBody,
  updateContractBody,
  createEnvironmentBody,
  createSnapshotBody,
  checkQuery,
};
