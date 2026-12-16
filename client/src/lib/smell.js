// Quick safety checks done in the browser, BEFORE hashing.
// Only true/false flags are sent to the server, never the value.

// Same rule as the server (server/src/services/drift.js).
export const SECRET_KEY_PATTERN = /(SECRET|PASSWORD|PASSWD|TOKEN|PRIVATE|KEY)/i;

const PLACEHOLDERS = new Set([
  'changeme',
  'change_me',
  'password',
  'secret',
  'test',
  'admin',
  'default',
  'example',
  'placeholder',
  'todo',
  'xxx',
  '12345',
  '123456',
]);

const LOCALHOST_PATTERN = /(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])/i;
const MIN_SECRET_LENGTH = 12;

export function isSecretKey(key) {
  return SECRET_KEY_PATTERN.test(key);
}

export function isWeakSecret(key, value) {
  if (!isSecretKey(key) || value === '') return false;
  if (PLACEHOLDERS.has(value.toLowerCase())) return true;
  if (/^(.)\1+$/.test(value)) return true; // e.g. "aaaaaaaaaaaaaaaa"
  return value.length < MIN_SECRET_LENGTH;
}

export function pointsToLocalhost(value) {
  return LOCALHOST_PATTERN.test(value);
}

export function smellCheck(key, value) {
  return {
    empty: value === '',
    weak: isWeakSecret(key, value),
    localhost: pointsToLocalhost(value),
  };
}
