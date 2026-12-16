import { describe, expect, test } from 'vitest';
import { parseEnv } from './parseEnv.js';

describe('parseEnv', () => {
  test('reads simple KEY=VALUE lines and skips blanks and comments', () => {
    const { entries, warnings } = parseEnv('# comment\n\nPORT=5000\nNODE_ENV=production\n');
    expect(entries).toEqual([
      { key: 'PORT', value: '5000' },
      { key: 'NODE_ENV', value: 'production' },
    ]);
    expect(warnings).toEqual([]);
  });

  test('supports export, quotes and values that contain =', () => {
    const { entries } = parseEnv('export API_URL="https://x.com/?a=1"\nNAME=\'hello world\'\nTOKEN=abc==');
    expect(entries).toEqual([
      { key: 'API_URL', value: 'https://x.com/?a=1' },
      { key: 'NAME', value: 'hello world' },
      { key: 'TOKEN', value: 'abc==' },
    ]);
  });

  test('removes inline comments from unquoted values only', () => {
    const { entries } = parseEnv('A=value # note\nB="value # kept"\nC=color#fff');
    expect(entries.map((e) => e.value)).toEqual(['value', 'value # kept', 'color#fff']);
  });

  test('keeps empty values and trims spaces', () => {
    const { entries } = parseEnv('  SENTRY_DSN =   \nPORT = 80 ');
    expect(entries).toEqual([
      { key: 'SENTRY_DSN', value: '' },
      { key: 'PORT', value: '80' },
    ]);
  });

  test('duplicate keys: last value wins and a warning is added', () => {
    const { entries, warnings } = parseEnv('PORT=1\nPORT=2');
    expect(entries).toEqual([{ key: 'PORT', value: '2' }]);
    expect(warnings[0].message).toMatch(/appears again/);
  });

  test('skips invalid lines with a warning that has the line number', () => {
    const { entries, warnings } = parseEnv('just text\n1BAD=x\nOK=1');
    expect(entries).toEqual([{ key: 'OK', value: '1' }]);
    expect(warnings.map((w) => w.line)).toEqual([1, 2]);
  });

  test('handles Windows line endings and a missing closing quote', () => {
    const { entries, warnings } = parseEnv('A=1\r\nB="open');
    expect(entries).toEqual([
      { key: 'A', value: '1' },
      { key: 'B', value: 'open' },
    ]);
    expect(warnings[0].message).toMatch(/missing closing/);
  });

  test('empty or missing input gives no entries', () => {
    expect(parseEnv('').entries).toEqual([]);
    expect(parseEnv(undefined).entries).toEqual([]);
  });
});
