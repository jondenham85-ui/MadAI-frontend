const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = fs.readFileSync(new URL('../supabase/functions/madsi-agents/app.mjs', import.meta.url), 'utf8');

test('staging route is owner-only and requires approved status plus immutable digest match',()=>{
  assert.match(app,/stageParts\[1\]==='tools'/);
  assert.match(app,/if\(!isOwner\)throw fault\(403,'Owner access required'\)/);
  assert.match(app,/tool\.status!=='approved'/);
  assert.match(app,/madsi_tool_versions\?tool_id=/);
  assert.match(app,/version\.artifact_sha256!==tool\.artifact_sha256/);
});

test('staging route validates both contracts and limits runner target to dedicated workers.dev',()=>{
  assert.match(app,/validateJsonValue\(version\.input_schema,input\)/);
  assert.match(app,/validateJsonValue\(version\.output_schema,result\.result\)/);
  assert.match(app,/hostname\.endsWith\('\.workers\.dev'\)/);
  assert.match(app,/AbortSignal\.timeout\(7000\)/);
});

test('staging records requested, blocked and completed audit events and keeps customer execution disabled',()=>{
  assert.match(app,/event_type:'staging_requested'/);
  assert.match(app,/event_type:'execution_blocked'/);
  assert.match(app,/event_type:'staging_completed'/);
  assert.match(app,/customerExecutionEnabled:false/);
});

test('staging route is owner-only and requires approved status plus immutable digest match',()=>{
  assert.match(app,/stageParts\[1\]==='tools'/);
  assert.match(app,/if\(!isOwner\)throw fault\(403,'Owner access required'\)/);
  assert.match(app,/tool\.status!=='approved'/);
  assert.match(app,/madsi_tool_versions\?tool_id=/);
  assert.match(app,/version\.artifact_sha256!==tool\.artifact_sha256/);
});

test('staging route validates both contracts and limits runner target to dedicated workers.dev',()=>{
  assert.match(app,/validateJsonValue\(version\.input_schema,input\)/);
  assert.match(app,/validateJsonValue\(version\.output_schema,result\.result\)/);
  assert.match(app,/hostname\.endsWith\('\.workers\.dev'\)/);
  assert.match(app,/AbortSignal\.timeout\(7000\)/);
});

test('staging records requested, blocked and completed audit events and keeps customer execution disabled',()=>{
  assert.match(app,/event_type:'staging_requested'/);
  assert.match(app,/event_type:'execution_blocked'/);
  assert.match(app,/event_type:'staging_completed'/);
  assert.match(app,/customerExecutionEnabled:false/);
});
