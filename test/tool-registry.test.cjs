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

test('static review records a stable SHA-256 digest without executing code',async()=>{const {analyzeToolArtifact}=await import('../supabase/functions/madsi-agents/tool-registry.mjs');const source='export function run(input){ return input.value; }';const result=await analyzeToolArtifact(source);assert.match(result.artifact_sha256,/^[a-f0-9]{64}$/);assert.equal(result.execution_enabled,false);assert.equal(result.findings.length,0);assert.equal(result.result,'no_known_risky_patterns_detected');});
test('static review flags dynamic execution and network capabilities',async()=>{const {analyzeToolArtifact}=await import('../supabase/functions/madsi-agents/tool-registry.mjs');const result=await analyzeToolArtifact('const x = eval(input); fetch("https://example.invalid");');assert.equal(result.result,'manual_review_required');assert.ok(result.findings.some(item=>item.id==='dynamic-code'));assert.ok(result.findings.some(item=>item.id==='network-access'));});
test('static review rejects invalid or oversized artifacts',async()=>{const {analyzeToolArtifact}=await import('../supabase/functions/madsi-agents/tool-registry.mjs');await assert.rejects(analyzeToolArtifact(''));await assert.rejects(analyzeToolArtifact('x'.repeat(30001)));});

test('validates supported JSON Schema definitions and rejects unknown keywords',async()=>{
 const {validateJsonSchemaDefinition}=await import('../supabase/functions/madsi-agents/tool-registry.mjs');
 assert.equal(validateJsonSchemaDefinition({type:'object',properties:{name:{type:'string',minLength:1,maxLength:40}},required:['name'],additionalProperties:false}),true);
 assert.throws(()=>validateJsonSchemaDefinition({type:'string',pattern:'.*'}),error=>error.status===400);
 assert.throws(()=>validateJsonSchemaDefinition({type:'array'}),error=>error.status===400);
});

test('validates staged inputs and outputs against bounded JSON contracts',async()=>{
 const {validateJsonValue}=await import('../supabase/functions/madsi-agents/tool-registry.mjs');
 const schema={type:'object',properties:{count:{type:'integer',minimum:1,maximum:5},label:{type:'string',maxLength:8}},required:['count'],additionalProperties:false};
 assert.equal(validateJsonValue(schema,{count:3,label:'ready'}),null);
 assert.match(validateJsonValue(schema,{count:9}),/exceeds maximum/);
 assert.match(validateJsonValue(schema,{count:2,extra:true}),/additional property/);
 assert.match(validateJsonValue(schema,{label:'missing'}),/required property/);
});
