const { test } = require('node:test');
const assert = require('node:assert/strict');
const load = () => import('../lib/madsi-capabilities.mjs');

test('catalog identifiers are unique and metadata is immutable', async () => {
  const { MADSI_CAPABILITIES, listCapabilities } = await load();
  const ids = MADSI_CAPABILITIES.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(Object.isFrozen(MADSI_CAPABILITIES));
  assert.ok(MADSI_CAPABILITIES.every((item) => Object.isFrozen(item)));
  assert.equal(listCapabilities({ lifecycle: 'registered' }).length, 17);
  assert.equal(listCapabilities({ lifecycle: 'planned' }).length, 12);
});

test('unknown, planned, and registered capabilities fail closed', async () => {
  const { authorizeCapability } = await load();
  assert.deepEqual(authorizeCapability('tool.shopify.write', { role: 'OWNER', approved: true }), {
    allowed: false, reason: 'capability_not_available', lifecycle: 'planned',
  });
  assert.equal(authorizeCapability('agent.research', { role: 'OWNER' }).reason, 'capability_not_available');
  assert.equal(authorizeCapability('made.up', { role: 'OWNER' }).reason, 'unknown_capability');
});

test('MADSI Core is owner-only and planning does not require approval', async () => {
  const { authorizeCapability } = await load();
  assert.equal(authorizeCapability('core.orchestrate', { role: 'USER' }).reason, 'role_not_permitted');
  assert.deepEqual(authorizeCapability('core.orchestrate', { role: 'OWNER' }), {
    allowed: true, capabilityId: 'core.orchestrate', effect: 'plan',
    risk: 'low', requiresApproval: false,
  });
});

test('knowledge promotion requires owner role, scope, and explicit approval', async () => {
  const { authorizeCapability } = await load();
  assert.equal(authorizeCapability('knowledge.review', { role: 'OWNER' }).reason, 'missing_scopes');
  assert.equal(authorizeCapability('knowledge.review', {
    role: 'OWNER', scopes: ['knowledge:review'],
  }).reason, 'approval_required');
  assert.equal(authorizeCapability('knowledge.review', {
    role: 'USER', scopes: ['knowledge:review'], approved: true,
  }).reason, 'role_not_permitted');
  assert.equal(authorizeCapability('knowledge.review', {
    role: 'OWNER', scopes: ['knowledge:review'], approved: true,
  }).allowed, true);
});

test('arbitrary arguments cannot widen an approved capability', async () => {
  const { authorizeCapability } = await load();
  const decision = authorizeCapability('core.orchestrate', {
    role: 'OWNER', scopes: ['*', 'admin', 'shopify:write'], approved: true,
    command: 'delete production database', url: 'https://example.invalid',
  });
  assert.equal(decision.allowed, true);
  assert.equal(decision.capabilityId, 'core.orchestrate');
  assert.equal(decision.effect, 'plan');
  assert.equal(decision.risk, 'low');
});
