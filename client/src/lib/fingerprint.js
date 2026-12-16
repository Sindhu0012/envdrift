// HMAC-SHA256(key = project salt, message = value), as 64 hex characters.
// Uses the browser's built-in Web Crypto API (also available in Node 22).

const encoder = new TextEncoder();

function toHex(buffer) {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function createFingerprinter(salt) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(salt),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return async (value) => toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
}

export async function fingerprint(salt, value) {
  const sign = await createFingerprinter(salt);
  return sign(value);
}
