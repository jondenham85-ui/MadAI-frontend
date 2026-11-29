const test = require('node:test');
const assert = require('node:assert/strict');

test('parses a plain structured agent response', async () => {
  const { parseAgentOutput } = await import('../supabase/functions/madsi-agents/structured-output.mjs');
  assert.deepEqual(parseAgentOutput('{"summary":"ready","artifacts":[],"proposedActions":[]}'), {
    summary: 'ready', artifacts: [], proposedActions: []
  });
});

test('parses a fenced JSON response', async () => {
  const { parseAgentOutput } = await import('../supabase/functions/madsi-agents/structured-output.mjs');
  assert.equal(parseAgentOutput('```json\n{"summary":"ready"}\n```').summary, 'ready');
});

test('extracts a JSON object surrounded by harmless prose', async () => {
  const { parseAgentOutput } = await import('../supabase/functions/madsi-agents/structured-output.mjs');
  assert.equal(parseAgentOutput('Result:\n{"summary":"ready"}\nThat is the result.').summary, 'ready');
});

test('rejects malformed or empty agent output', async () => {
  const { parseAgentOutput } = await import('../supabase/functions/madsi-agents/structured-output.mjs');
  assert.throws(() => parseAgentOutput(''), /non-empty/);
  assert.throws(() => parseAgentOutput('not JSON'), /valid JSON/);
});
