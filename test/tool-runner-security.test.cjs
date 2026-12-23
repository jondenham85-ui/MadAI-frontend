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
  const loadOptions = source.match(/env\.LOADER\.load\(\{([\s\S]*?)\n  \}\);/);
  assert.ok(loadOptions, 'Dynamic Worker loader options must be present');
  assert.doesNotMatch(loadOptions[1], /\benv\s*:/, 'No host environment is passed into generated code');
});

test('each run is CPU and wall-clock bounded', () => {
  assert.match(source, /const CPU_MS = 50/);
  assert.match(source, /limits: \{ cpuMs: CPU_MS, subRequests: 1 \}/);
  assert.match(source, /const TIMEOUT_MS = 5_000/);
});

test('request, input, and output sizes are bounded', () => {
  assert.match(source, /MAX_BODY_BYTES/);
  assert.match(source, /MAX_INPUT_BYTES/);
  assert.match(source, /MAX_OUTPUT_BYTES/);
  assert.match(source, /MAX_ARTIFACT_CHARS/);
});

test('runner requires the exact reviewed artifact SHA-256 digest', () => {
  assert.match(source, /artifact_sha256: string/);
  assert.match(source, /crypto\.subtle\.digest\(\s*"SHA-256"/);
  assert.match(source, /artifact_digest_mismatch/);
  assert.match(source, /!\/\^\[a-f0-9\]\{64\}\$\//);
});

test('runner rejects missing or malformed bearer credentials before execution', () => {
  assert.match(source, /authorization\.match\(\/\^Bearer/);
  assert.match(source, /!configuredToken/);
});

test('runner applies a Dynamic Worker subrequest limit in addition to CPU and network limits', () => {
  assert.match(source, /limits: \{ cpuMs: CPU_MS, subRequests: 1 \}/);
});

test('runner accepts only a single well-formed bearer credential and fails closed without a configured secret', () => {
  assert.match(source, /const authorization = request\.headers\.get\("authorization"\) \?\? ""/);
  assert.ok(source.includes("authorization.match(/^Bearer ([^" + String.fromCharCode(92) + "s]+)$/i)"));
  assert.match(source, /typeof env\.MADSI_RUNNER_TOKEN === "string"/);
  assert.match(source, /!bearer \|\| !configuredToken \|\| !constantTimeEqual\(bearer\[1\], configuredToken\)/);
});

test('runner does not return runtime stack traces or internal error messages', () => {
  assert.match(source, /return json\(422, \{ error: "tool_execution_failed" \}\)/);
  assert.match(source, /Do not return stack traces or runtime internals/);
});

test('runner enforces a strict output byte ceiling before returning results', () => {
  assert.match(source, /new TextEncoder\(\)\.encode\(encoded\)\.byteLength > MAX_OUTPUT_BYTES/);
  assert.match(source, /tool_output_too_large/);
});

test('runner rejects undefined results rather than returning a false success', () => {
  assert.match(source, /if \(result === undefined\)/);
  assert.match(source, /tool_result_missing/);
});

test('runner accepts only JSON request bodies', () => {
  assert.match(source, /contentType !== "application\/json"/);
  assert.match(source, /content_type_must_be_json/);
});

test('each invocation creates a fresh Dynamic Worker rather than reusing executable state', () => {
  assert.match(source, /env\.LOADER\.load\(/);
  assert.doesNotMatch(source, /env\.LOADER\.get\(/);
});


test('generated artifact runs in a strict function with no WorkerEntrypoint receiver', () => {
  assert.match(source, /async function \(\) \{[\\s\\S]*?\\$\{artifact\}[\\s\\S]*?\}\\.call\(undefined\)/);
  assert.doesNotMatch(source, /async \(\) => \{[\\s\\S]*?\\$\{artifact\}/);
});
