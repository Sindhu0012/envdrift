// Turns the text of a .env file into [{ key, value }].
// Runs only in the browser: values are never sent to the server.

export const KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

function readValue(rawValue, lineNumber, warnings) {
  const value = rawValue.trim();
  const quote = value[0];

  if (quote === '"' || quote === "'") {
    const end = value.indexOf(quote, 1);
    if (end === -1) {
      warnings.push({ line: lineNumber, message: `Line ${lineNumber}: missing closing ${quote}` });
      return value.slice(1);
    }
    return value.slice(1, end);
  }

  // Unquoted values: " # comment" at the end is a comment, not part of the value.
  const commentStart = value.search(/\s#/);
  return commentStart === -1 ? value : value.slice(0, commentStart).trim();
}

export function parseEnv(text) {
  const values = new Map();
  const warnings = [];
  const lines = String(text ?? '').split(/\r?\n/);

  lines.forEach((line, index) => {
    const lineNumber = index + 1;
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith('#')) return;

    const body = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed;
    const equals = body.indexOf('=');
    if (equals === -1) {
      warnings.push({ line: lineNumber, message: `Line ${lineNumber}: no "=" found, skipped` });
      return;
    }

    const key = body.slice(0, equals).trim();
    if (!KEY_PATTERN.test(key)) {
      warnings.push({ line: lineNumber, message: `Line ${lineNumber}: "${key}" is not a valid key name, skipped` });
      return;
    }

    if (values.has(key)) {
      warnings.push({ line: lineNumber, message: `Line ${lineNumber}: ${key} appears again, the last value wins` });
    }
    values.set(key, readValue(body.slice(equals + 1), lineNumber, warnings));
  });

  return {
    entries: [...values].map(([key, value]) => ({ key, value })),
    warnings,
  };
}
