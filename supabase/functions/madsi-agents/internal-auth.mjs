// Internal scheduler authentication shared by MADSI Edge Functions and trusted workers.
// Store only the SHA-256 digest in configuration; never log or persist the raw scheduler secret.
export async function sha256Hex(value, cryptoImpl = crypto) {
  const digest = await cryptoImpl.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function constantTimeEqual(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return false;
  let mismatch = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index++) {
    mismatch |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }
  return mismatch === 0;
}

export async function verifySchedulerSecret(supplied, expectedSha256, cryptoImpl = crypto) {
  if (typeof supplied !== 'string' || supplied.length < 32 || supplied.length > 256) return false;
  if (typeof expectedSha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(expectedSha256)) return false;
  return constantTimeEqual(await sha256Hex(supplied, cryptoImpl), expectedSha256.toLowerCase());
}

export function validateInternalInferenceRequest(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (typeof input.userId !== 'string' || !uuid.test(input.userId)) return null;
  if (typeof input.requestKey !== 'string' || !uuid.test(input.requestKey)) return null;
  if (input.kind !== 'task') return null;
  if (typeof input.prompt !== 'string' || !input.prompt.trim() || input.prompt.length > 8000) return null;
  if (input.build !== false) return null;
  return Object.freeze({
    userId: input.userId,
    requestKey: input.requestKey,
    kind: input.kind,
    prompt: input.prompt.trim(),
    build: false,
  });
}
