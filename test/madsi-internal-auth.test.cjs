const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=()=>import('../supabase/functions/madsi-agents/internal-auth.mjs');
const userId='00000000-0000-4000-8000-000000000001';
const requestKey='00000000-0000-4000-8000-000000000002';

test('scheduler secret verification accepts only the matching SHA-256 digest',async()=>{
  const {sha256Hex,verifySchedulerSecret}=await load();
  const secret='a-secure-test-scheduler-secret-with-enough-entropy';
  const digest=await sha256Hex(secret);
  assert.equal(await verifySchedulerSecret(secret,digest),true);
  assert.equal(await verifySchedulerSecret(secret+'x',digest),false);
  assert.equal(await verifySchedulerSecret(secret,'not-a-digest'),false);
  assert.equal(await verifySchedulerSecret('short',digest),false);
});

test('constant-time comparison handles unequal lengths without throwing',async()=>{
  const {constantTimeEqual}=await load();
  assert.equal(constantTimeEqual('abc','abc'),true);
  assert.equal(constantTimeEqual('abc','abd'),false);
  assert.equal(constantTimeEqual('abc','abcd'),false);
  assert.equal(constantTimeEqual(null,'abc'),false);
});

test('internal inference requests are bounded to authenticated non-build task work',async()=>{
  const {validateInternalInferenceRequest}=await load();
  const valid=validateInternalInferenceRequest({userId,requestKey,kind:'task',prompt:'Analyze our revenue funnel',build:false});
  assert.equal(valid.userId,userId);
  assert.equal(valid.prompt,'Analyze our revenue funnel');
  assert.equal(validateInternalInferenceRequest({...valid,kind:'chat'}),null);
  assert.equal(validateInternalInferenceRequest({...valid,build:true}),null);
  assert.equal(validateInternalInferenceRequest({...valid,userId:'bad'}),null);
  assert.equal(validateInternalInferenceRequest({...valid,requestKey:'bad'}),null);
  assert.equal(validateInternalInferenceRequest({...valid,prompt:' ' }),null);
  assert.equal(validateInternalInferenceRequest({...valid,prompt:'x'.repeat(8001)}),null);
  assert.equal(validateInternalInferenceRequest([]),null);
});
