const test = require('node:test');
const assert = require('node:assert/strict');
const runtimeModule = import('../lib/madsi-tool-runtime.mjs');

const validInput = { repository: 'jondenham85-ui/MadAI-frontend', ref: 'main' };
const owner = { role: 'OWNER', scopes: ['repository:read'], userId: 'owner-1' };

test('repository snapshot schema rejects unknown properties and alternate targets', async () => {
  const { validateCapabilityInput } = await runtimeModule;
  assert.deepEqual(validateCapabilityInput('tool.repository.snapshot', validInput), { valid: true });
  assert.equal(validateCapabilityInput('tool.repository.snapshot', { ...validInput, url: 'https://evil.example' }).valid, false);
  assert.equal(validateCapabilityInput('tool.repository.snapshot', { repository: 'someone/else', ref: 'main' }).valid, false);
  assert.equal(validateCapabilityInput('tool.repository.snapshot', { repository: validInput.repository, ref: 'develop' }).valid, false);
});

test('runtime fails closed for non-owner and missing scope', async () => {
  const { createCapabilityRuntime } = await runtimeModule;
  const execute = createCapabilityRuntime({ adapters: { 'tool.repository.snapshot': async () => ({ fileCount: 1 }) } });
  const nonOwner = await execute({ capabilityId: 'tool.repository.snapshot', input: validInput, context: { role: 'USER', scopes: ['repository:read'] } });
  const noScope = await execute({ capabilityId: 'tool.repository.snapshot', input: validInput, context: { role: 'OWNER', scopes: [] } });
  assert.equal(nonOwner.status, 'rejected');
  assert.equal(nonOwner.error.code, 'role_not_permitted');
  assert.equal(noScope.status, 'rejected');
  assert.equal(noScope.error.code, 'missing_scopes');
});

test('runtime returns a bounded execution receipt after a read-only adapter succeeds', async () => {
  const { createCapabilityRuntime } = await runtimeModule;
  const execute = createCapabilityRuntime({ adapters: { 'tool.repository.snapshot': async () => ({ repository: validInput.repository, ref: 'main', fileCount: 12, readOnly: true, commit: 'abc123' }) } });
  const receipt = await execute({ capabilityId: 'tool.repository.snapshot', input: validInput, context: owner });
  assert.equal(receipt.status, 'completed');
  assert.equal(receipt.capabilityId, 'tool.repository.snapshot');
  assert.equal(receipt.result.readOnly, true);
  assert.equal(receipt.evidence[0].provider, 'github_public_repository_api');
  assert.equal(receipt.evidence[0].commit, 'abc123');
  assert.ok(receipt.completedAt);
});

test('repository adapter uses only its fixed public read endpoint', async () => {
  const { createRepositorySnapshotAdapter } = await runtimeModule;
  const calls = [];
  const adapter = createRepositorySnapshotAdapter({ fetchImpl: async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => ({ sha: 'tree-sha', tree: [{ type: 'blob', path: 'lib/a.mjs' }, { type: 'tree', path: 'nested' }] }) };
  } });
  const result = await adapter({ repository: 'jondenham85-ui/MadAI-frontend', ref: 'main' });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.github.com/repos/jondenham85-ui/MadAI-frontend/git/trees/main?recursive=1');
  assert.equal(calls[0].options.method, 'GET');
  assert.equal(result.fileCount, 1);
  assert.equal(result.readOnly, true);
});

test('provider failures become failed receipts without leaking provider details', async () => {
  const { createCapabilityRuntime } = await runtimeModule;
  const execute = createCapabilityRuntime({ adapters: { 'tool.repository.snapshot': async () => { const e = new Error('provider offline'); e.code = 'provider_unavailable'; throw e; } } });
  const receipt = await execute({ capabilityId: 'tool.repository.snapshot', input: validInput, context: owner });
  assert.equal(receipt.status, 'rejected');
  assert.equal(receipt.error.code, 'provider_unavailable');
  assert.equal(receipt.error.message, 'provider offline');
});
