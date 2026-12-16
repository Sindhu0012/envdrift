import { parseEnv } from './parseEnv.js';
import { smellCheck } from './smell.js';
import { createFingerprinter } from './fingerprint.js';

export const MAX_KEYS = 300;

// .env text -> what we send to the server + a masked preview for the user.
// The returned "entries" never contain the real values.
export async function buildSnapshot(text, salt) {
  const { entries: parsed, warnings } = parseEnv(text);
  if (parsed.length > MAX_KEYS) {
    throw new Error(`Too many keys (${parsed.length}). The limit is ${MAX_KEYS}.`);
  }

  const sign = await createFingerprinter(salt);
  const entries = [];
  const preview = [];

  for (const { key, value } of parsed) {
    const flags = smellCheck(key, value);
    entries.push({ key, fingerprint: await sign(value), flags });
    preview.push({ key, masked: value === '' ? '(empty)' : '••••••••', flags });
  }

  return { entries, preview, warnings };
}
