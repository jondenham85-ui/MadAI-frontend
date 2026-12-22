const test = require('node:test');
const assert = require('node:assert/strict');
const load = async () => (await import('../supabase/functions/madsi-agents/tool-registry.mjs')).validateToolProposal;
const valid={slug:'csv-cleaner',name:'CSV Cleaner',description:'Validate and normalize uploaded CSV data.',version:1,inputSchema:{type:'object'},outputSchema:{type:'object'},artifact:'export function run(input){ return input; }'};
test('accepts a bounded tool proposal and normalizes its slug',async()=>{const validateToolProposal=await load();const value=validateToolProposal({...valid,slug:' CSV-Cleaner '});assert.equal(value.slug,'csv-cleaner');assert.equal(value.test_report.status,'not_run');});
test('rejects reserved or malformed slugs',async()=>{const validateToolProposal=await load();for(const slug of ['tools','bad_slug','a','has space'])assert.throws(()=>validateToolProposal({...valid,slug}));});
test('rejects missing artifacts and oversized source',async()=>{const validateToolProposal=await load();assert.throws(()=>validateToolProposal({...valid,artifact:''}));assert.throws(()=>validateToolProposal({...valid,artifact:'x'.repeat(30001)}));});
test('rejects non-object schemas',async()=>{const validateToolProposal=await load();assert.throws(()=>validateToolProposal({...valid,inputSchema:[]}));});

test('rejects invalid proposals with a client validation status',async()=>{const validateToolProposal=await load();assert.throws(()=>validateToolProposal({}),error=>error.status===400);assert.throws(()=>validateToolProposal({...{slug:'csv-cleaner',name:'CSV Cleaner',description:'Validate CSV files',version:1,inputSchema:{},outputSchema:{},artifact:'export const run = true;'},name:''}),error=>error.status===400);});

test('bounds test report metadata to prevent oversized registry records',async()=>{const validateToolProposal=await load();assert.throws(()=>validateToolProposal({...valid,testReport:{details:'x'.repeat(9000)}}),error=>error.status===400);assert.equal(validateToolProposal({...valid,testReport:{status:'passed'}}).test_report.status,'passed');});
