const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = fs.readFileSync(path.join(__dirname, '../supabase/functions/madsi-agents/app.mjs'), 'utf8');

test('first-party readiness route is owner-only and requires approved status plus immutable digest match',()=>{
  assert.ok(app.includes("stageParts[1]==='tools'"));
  assert.ok(app.includes("if(!isOwner)throw fault(403,'Owner access required')"));
  assert.ok(app.includes("tool.status!=='approved'"));
  assert.ok(app.includes('madsi_tool_versions?tool_id='));
  assert.ok(app.includes('version.artifact_sha256!==tool.artifact_sha256'));
});

test('readiness route validates input contract without invoking an external runner',()=>{
  assert.ok(app.includes('validateJsonValue(version.input_schema,input)'));
  assert.ok(app.includes('generated_code_execution_disabled'));
  assert.ok(!app.includes('MADSI_TOOL_RUNNER_URL'));
  assert.ok(!app.includes('fetchImpl(parsedRunnerUrl'));
});

test('generated artifacts remain unexecuted and customer execution stays disabled',()=>{
  assert.ok(app.includes("status:'not_executed'"));
  assert.ok(app.includes("event_type:'execution_blocked'"));
  assert.ok(app.includes('customerExecutionEnabled:false'));
  assert.ok(app.includes('Generated code is never executed by the MADSI Agents API'));
});
