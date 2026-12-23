const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = fs.readFileSync(path.join(__dirname, '../supabase/functions/madsi-agents/app.mjs'), 'utf8');

test('first-party readiness route is owner-only and requires approved status plus immutable digest match',()=>{
  assert.match(app,/stageParts\\[1\\]==='tools'/);
  assert.match(app,/if\\(!isOwner\\)throw fault\\(403,'Owner access required'\\)/);
  assert.match(app,/tool\\.status!=='approved'/);
  assert.match(app,/madsi_tool_versions\\?tool_id=/);
  assert.match(app,/version\\.artifact_sha256!==tool\\.artifact_sha256/);
});

test('readiness route validates input contract without invoking an external runner',()=>{
  assert.match(app,/validateJsonValue\\(version\\.input_schema,input\\)/);
  assert.match(app,/generated_code_execution_disabled/);
  assert.doesNotMatch(app,/MADSI_TOOL_RUNNER_URL/);
  assert.doesNotMatch(app,/hostname\\.endsWith\\('\\.workers\\.dev'\\)/);
  assert.doesNotMatch(app,/fetchImpl\\(parsedRunnerUrl/);
});

test('generated artifacts remain unexecuted and customer execution stays disabled',()=>{
  assert.match(app,/status:'not_executed'/);
  assert.match(app,/event_type:'execution_blocked'/);
  assert.match(app,/customerExecutionEnabled:false/);
  assert.match(app,/Generated code is never executed by the MADSI Agents API/);
});
