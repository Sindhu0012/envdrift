import { createHmac } from 'node:crypto';
import { describe, expect, test } from 'vitest';
import { fingerprint } from './fingerprint.js';
import { buildSnapshot } from './buildSnapshot.js';

describe('fingerprint', () => {
  test('returns 64 lowercase hex characters', async () => {
    expect(await fingerprint('salt', 'value')).toMatch(/^[a-f0-9]{64}$/);
  });

  test('matches the standard HMAC-SHA256 from Node', async () => {
    const expected = createHmac('sha256', 'project-salt').update('my-secret').digest('hex');
    expect(await fingerprint('project-salt', 'my-secret')).toBe(expected);
  });

  test('same value + same salt = same fingerprint; different salt = different fingerprint', async () => {
    const a = await fingerprint('salt-1', 'same-value');
    expect(await fingerprint('salt-1', 'same-value')).toBe(a);
    expect(await fingerprint('salt-2', 'same-value')).not.toBe(a);
  });
});

describe('buildSnapshot', () => {
  test('never puts the real value in what is sent to the server', async () => {
    const secret = 'super-secret-value-123';
    const { entries, preview } = await buildSnapshot(`JWT_SECRET=${secret}\nPORT=80`, 'salt');

    expect(JSON.stringify(entries)).not.toContain(secret);
    expect(JSON.stringify(preview)).not.toContain(secret);
    expect(entries[0]).toEqual({
      key: 'JWT_SECRET',
      fingerprint: expect.stringMatching(/^[a-f0-9]{64}$/),
      flags: { empty: false, weak: false, localhost: false },
    });
    expect(Object.keys(entries[0])).toEqual(['key', 'fingerprint', 'flags']);
  });

  test('includes the browser flags and parser warnings', async () => {
    const { entries, warnings } = await buildSnapshot('DB_PASSWORD=changeme\nnot a line', 'salt');
    expect(entries[0].flags.weak).toBe(true);
    expect(warnings).toHaveLength(1);
  });

  test('rejects more than 300 keys', async () => {
    const text = Array.from({ length: 301 }, (_, i) => `KEY_${i}=1`).join('\n');
    await expect(buildSnapshot(text, 'salt')).rejects.toThrow(/Too many keys/);
  });
});
