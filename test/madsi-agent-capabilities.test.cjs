const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const agents=fs.readFileSync(path.join(root,'supabase/functions/madsi-agents/app.mjs'),'utf8');
const api=fs.readFileSync(path.join(root,'supabase/functions/madsi-api/app.mjs'),'utf8');
const ai=fs.readFileSync(path.join(root,'supabase/functions/madsi-agents/ai.mjs'),'utf8');

test('MADSI specialist registry contains the complete expanded agent roster',()=>{
  for(const key of ['core','research','code','website','audit','business','revenue','funnel','task','data','creative','video','automation','scheduler','monitoring','integration','repository','auth']){
    assert.match(agents,new RegExp(key+":\\{name:"));
  }
});

test('non-owner accounts are restricted to their own Auth Agent',()=>{
  assert.match(agents,/if\(!isOwner&&agent!=='auth'\)throw fault\(403/);
  assert.match(agents,/if\(!isOwner&&stored\.agent!=='auth'\)throw fault\(404/);
  assert.match(agents,/You are MADSI Auth Agent/);
});

test('Revenue and Business agents only read Stripe reporting through the owner API',()=>{
  const start=agents.indexOf('async function readStripeRevenueEvidence');
  const end=agents.indexOf('async function readKnowledgeContext',start);
  assert.ok(start>=0&&end>start);
  const adapter=agents.slice(start,end);
  assert.match(adapter,/method:'GET'/);
  assert.doesNotMatch(adapter,/method:'POST'/);
  assert.match(agents,/READ-ONLY LIVE STRIPE REPORTING/);
});

test('only Core, Task, Code and Website agents can request existing project builds',()=>{
  assert.match(agents,/!\['core','task','code','website'\]\.includes\(agent\)/);
  assert.match(agents,/The requested project does not belong to the authenticated account/);
});

test('background AI tasks renew their processing lease and stop the heartbeat on completion',()=>{
  assert.match(api,/const heartbeat=setInterval\(async\(\)=>/);
  assert.match(api,/lease_expires_at:new Date\(Date\.now\(\)\+120000\)\.toISOString\(\)/);
  assert.match(api,/\.eq\('execution_request_id',executionKey\)/);
  assert.match(api,/finally\{\s*clearInterval\(heartbeat\);\s*\}/);
});

test('MADSI Core plans, delegates to bounded distinct specialists, and synthesizes their results',()=>{
  assert.match(agents,/if\(agent==='core'\)\{/);
  assert.match(agents,/const plannerSystem='You are the planning stage of MADSI Core/);
  assert.match(agents,/const allowedSpecialists=new Set\(Object\.keys\(agentGuidance\)\.filter\(key=>key!=='core'&&key!=='auth'\)\)/);
  assert.match(agents,/seenSpecialists\.has\(item\.agent\)/);
  assert.match(agents,/if\(assignments\.length===5\)break/);\n  assert.match(agents,/requiresDelegation&&!assignments\.length/);
  assert.match(agents,/const synthesisSystem='You are MADSI Core, the central intelligence/);
  assert.match(agents,/output\.orchestration=\{mode:'delegated'/);
  assert.match(agents,/output\.specialistResults=specialistResults/);
});

test('MADSI Core supplies repository and Stripe evidence when relevant specialists are delegated',()=>{
  assert.match(agents,/needsRepositorySnapshot=delegations\.some\(item=>\['code','audit','repository'\]\.includes\(item\.agent\)\)/);
  assert.match(agents,/needsStripeEvidence=isOwner&&delegations\.some\(item=>\['business','revenue'\]\.includes\(item\.agent\)\)/);
  assert.match(agents,/specialistSharedContext=\[\.\.\.specialistEvidence,referenceContext\]/);
});

test('MADSI Core bounds each inference stage to fit Supabase Edge Function runtime limits',()=>{
  assert.match(agents,/coreInferenceBudget=\{requestTimeoutMs:30000,maxWaitMs:75000\}/);
  assert.match(agents,/authorization,\.\.\.coreInferenceBudget/);
  assert.match(ai,/input\.requestTimeoutMs/);
  assert.match(ai,/input\.maxWaitMs/);
  assert.match(ai,/AbortSignal\.timeout\(requestTimeoutMs\)/);
  assert.match(ai,/Date\.now\(\)\+maxWaitMs/);
});

test('repository snapshot file reads are concurrent and individually bounded',()=>{
  assert.match(agents,/Promise\.all\(selected\.map\(async path/);
  assert.match(agents,/AbortSignal\.timeout\(6000\)/);
});

test('MADSI calculator evaluates arithmetic deterministically without eval',async()=>{
  const {evaluateMathRequest}=await import('../supabase/functions/madsi-agents/calculator.mjs');
  assert.deepEqual(evaluateMathRequest('What is 12 times 14?'),{expression:'12 * 14',result:168,formatted:'168'});
  assert.equal(evaluateMathRequest('Calculate (25 + 5) / 2').result,15);
  assert.deepEqual(evaluateMathRequest('Compute 10% of 80'),{expression:'(10/100)*80',result:8,formatted:'8'});
  assert.equal(evaluateMathRequest('What is 1 / 0'),null);
  assert.deepEqual(evaluateMathRequest('What is 2 + (3 * 4)'),{expression:'2 + (3 * 4)',result:14,formatted:'14'});
  assert.equal(evaluateMathRequest('Tell me about MADSI'),null);
});


test('authenticated Farmers page uses the shared MADSI workspace navigation',()=>{
  const page=fs.readFileSync(path.join(root,'app/agents/page.tsx'),'utf8');
  assert.match(page,/import NexusWorkspace from '@\/components\/layout\/NexusWorkspace'/);
  assert.match(page,/<NexusWorkspace><section className="mx-auto max-w-6xl space-y-6">/);
  assert.match(page,/<\/section><\/NexusWorkspace>/);
});
