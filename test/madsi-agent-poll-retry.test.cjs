const test = require('node:test');
const assert = require('node:assert/strict');

const getEnv = name => ({
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key'
})[name];
const authorization = 'Bearer header.payload.signature';
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json', ...headers }
});
const queued = () => json({ job: { id: 'job-123' } }, 202);
const completed = () => json({ job: { status: 'completed', result: { answer: '  Farmer completed the work.  ' } } });

test('recovers from a transient task-poll transport failure without resubmitting the task', async () => {
  const { askAI } = await import('../supabase/functions/madsi-agents/ai.mjs');
  let postCount = 0;
  let pollCount = 0;
  const fetchImpl = async (_url, options) => {
    if (options.method === 'POST') { postCount++; return queued(); }
    pollCount++;
    if (pollCount === 1) throw new TypeError('temporary network failure');
    return completed();
  };

  const answer = await askAI({ getEnv, fetchImpl, authorization, prompt: 'Run a safe test task' });
  assert.equal(answer, 'Farmer completed the work.');
  assert.equal(postCount, 1);
  assert.equal(pollCount, 2);
});

test('recovers from a transient 503 task-poll response', async () => {
  const { askAI } = await import('../supabase/functions/madsi-agents/ai.mjs');
  let pollCount = 0;
  const fetchImpl = async (_url, options) => {
    if (options.method === 'POST') return queued();
    pollCount++;
    if (pollCount === 1) return json({ error: 'temporary upstream issue' }, 503);
    return completed();
  };

  const answer = await askAI({ getEnv, fetchImpl, authorization, prompt: 'Run another safe test task' });
  assert.equal(answer, 'Farmer completed the work.');
  assert.equal(pollCount, 2);
});

test('does not retry non-transient task-poll authorization failures', async () => {
  const { askAI, ApiFault } = await import('../supabase/functions/madsi-agents/ai.mjs');
  let pollCount = 0;
  const fetchImpl = async (_url, options) => {
    if (options.method === 'POST') return queued();
    pollCount++;
    return json({ error: 'Authentication required' }, 401);
  };

  await assert.rejects(
    askAI({ getEnv, fetchImpl, authorization, prompt: 'Do not run without authorization' }),
    error => error instanceof ApiFault && error.status === 401 && error.payload.code === 'MADSI_TASK_STATUS_FAILED'
  );
  assert.equal(pollCount, 1);
});
