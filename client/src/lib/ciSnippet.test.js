import { describe, expect, test } from 'vitest';
import { buildCiStep, buildCurlCommand } from './ciSnippet.js';

describe('CI snippets', () => {
  const url = 'https://envdrift.example.com/api/projects/abc/check?env=production';

  test('curl command fails on HTTP errors and prints the body', () => {
    expect(buildCurlCommand(url)).toBe(`curl --fail-with-body -sS "${url}"`);
  });

  test('GitHub Actions step is valid YAML-shaped text', () => {
    const step = buildCiStep(url, 'production');
    expect(step.split('\n')).toEqual([
      '- name: EnvDrift deploy gate (production)',
      `  run: curl --fail-with-body -sS "${url}"`,
    ]);
  });
});
