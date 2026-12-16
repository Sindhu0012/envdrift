// Text shown in the Deploy Gate panel, ready to copy.

export function buildCurlCommand(checkUrl) {
  return `curl --fail-with-body -sS "${checkUrl}"`;
}

export function buildCiStep(checkUrl, envName) {
  return [
    `- name: EnvDrift deploy gate (${envName})`,
    `  run: curl --fail-with-body -sS "${checkUrl}"`,
  ].join('\n');
}
