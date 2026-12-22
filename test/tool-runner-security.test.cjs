const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const source = fs.readFileSync('madsi-tool-runner/src/index.ts', 'utf8');

test('runner requires a server-side bearer token', () => {
  assert.match(source, /MADSI_RUNNER_TOKEN/);
  assert.match(source, /constantTimeEqual/);
  assert.match(source, /return json\(401, \{ error: "unauthorized" \}\)/);
});

test('generated code receives no host bindings and has outbound network denied', () => {
  assert.match(source, /globalOutbound: null/);
  assert.match(source, /env:\s*\{/);
  assert.doesNotMatch(source, /env:\s*\{\s*[^}]+\}/);
  assert.match(source, /env: Env/);
});

test('each run is CPU and wall-clock bounded', () => {
  assert.match(source, /const CPU_MS = 50/);
  assert.match(source, /limits: \{ cpuMs: CPU_MS \}/);
  assert.match(source, /const TIMEOUT_MS = 5_000/);
});

test('request, input, and output sizes are bounded', () => {
  assert.match(source, /MAX_BODY_BYTES/);
  assert.match(source, /MAX_INPUT_BYTES/);
  assert.match(source, /MAX_OUTPUT_BYTES/);
  assert.match(source, /MAX_ARTIFACT_CHARS/);
});
