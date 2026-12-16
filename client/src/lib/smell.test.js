import { describe, expect, test } from 'vitest';
import { isSecretKey, isWeakSecret, pointsToLocalhost, smellCheck } from './smell.js';

describe('smell checks', () => {
  test('recognises secret-looking key names', () => {
    expect(isSecretKey('JWT_SECRET')).toBe(true);
    expect(isSecretKey('STRIPE_SECRET_KEY')).toBe(true);
    expect(isSecretKey('DB_PASSWORD')).toBe(true);
    expect(isSecretKey('PORT')).toBe(false);
  });

  test('flags placeholder and short secrets as weak', () => {
    expect(isWeakSecret('JWT_SECRET', 'changeme')).toBe(true);
    expect(isWeakSecret('JWT_SECRET', 'PASSWORD')).toBe(true);
    expect(isWeakSecret('JWT_SECRET', 'short1')).toBe(true);
    expect(isWeakSecret('JWT_SECRET', 'aaaaaaaaaaaaaaaaaaaa')).toBe(true);
  });

  test('does not flag strong secrets or non-secret keys', () => {
    expect(isWeakSecret('JWT_SECRET', 'k8#Qz!1vR9@pL2wX')).toBe(false);
    expect(isWeakSecret('NODE_ENV', 'test')).toBe(false);
    expect(isWeakSecret('JWT_SECRET', '')).toBe(false); // empty is reported separately
  });

  test('detects localhost addresses', () => {
    expect(pointsToLocalhost('postgres://u:p@localhost:5432/db')).toBe(true);
    expect(pointsToLocalhost('http://127.0.0.1:3000')).toBe(true);
    expect(pointsToLocalhost('http://[::1]:80')).toBe(true);
    expect(pointsToLocalhost('https://api.example.com')).toBe(false);
  });

  test('smellCheck combines all flags', () => {
    expect(smellCheck('SENTRY_DSN', '')).toEqual({ empty: true, weak: false, localhost: false });
    expect(smellCheck('API_URL', 'http://localhost')).toEqual({ empty: false, weak: false, localhost: true });
  });
});
