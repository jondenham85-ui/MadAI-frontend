const SLUG=/^[a-z][a-z0-9-]{1,47}$/;
const RESERVED=new Set(['admin','auth','billing','payments','system','tools','registry']);
const plain=(value,max)=>typeof value==='string'&&value.trim().length>0&&value.length<=max;
const invalid=message=>Object.assign(new Error(message),{status:400});
export function validateToolProposal(input){
  if(!input||typeof input!=='object'||Array.isArray(input))throw invalid('Tool proposal must be an object');
  const slug=typeof input.slug==='string'?input.slug.trim().toLowerCase():'';
  if(!SLUG.test(slug)||RESERVED.has(slug))throw invalid('Tool slug must be 2–48 lowercase letters, numbers or hyphens and cannot use a reserved name');
  if(!plain(input.name,100))throw invalid('Tool name must contain 1–100 characters');
  if(!plain(input.description,1200))throw invalid('Tool description must contain 1–1200 characters');
  if(!Number.isInteger(input.version)||input.version<1||input.version>1000)throw invalid('Tool version must be a positive integer');
  const schema=value=>value&&typeof value==='object'&&!Array.isArray(value)&&JSON.stringify(value).length<=12000;
  if(!schema(input.inputSchema)||!schema(input.outputSchema))throw invalid('Input and output schemas must be JSON objects no larger than 12 KB each');
  if(typeof input.artifact!=='string'||!input.artifact.trim()||input.artifact.length>30000)throw invalid('Tool artifact must contain 1–30000 characters');
  const testReport=input.testReport&&typeof input.testReport==='object'&&!Array.isArray(input.testReport)?input.testReport:{status:'not_run'};
  let reportSize;
  try{reportSize=JSON.stringify(testReport).length}catch{throw invalid('Test report must be valid JSON data')}
  if(reportSize>8000)throw invalid('Test report must be no larger than 8 KB');
  return {slug,name:input.name.trim(),description:input.description.trim(),version:input.version,input_schema:input.inputSchema,output_schema:input.outputSchema,artifact:input.artifact,test_report:testReport};
}

const STATIC_RULES=[
  {id:'dynamic-code',pattern:/\\b(?:eval|Function)\\s*\\(/,severity:'high',message:'Dynamic code evaluation detected.'},
  {id:'dynamic-import',pattern:/\\bimport\\s*\\(/,severity:'high',message:'Dynamic imports require manual dependency review.'},
  {id:'network-access',pattern:/\\b(?:fetch|WebSocket|XMLHttpRequest|EventSource)\\b/,severity:'high',message:'Network-capable API reference detected.'},
  {id:'runtime-process',pattern:/\\b(?:process|Deno|Bun|child_process|execSync|spawn)\\b/,severity:'high',message:'Host or process runtime reference detected.'},
  {id:'filesystem',pattern:/\\b(?:readFile|writeFile|openSync|localStorage|indexedDB)\\b/,severity:'medium',message:'Storage or filesystem API reference detected.'},
  {id:'credential-pattern',pattern:/\\b(?:secret|api[_-]?key|access[_-]?token|password)\\b/i,severity:'medium',message:'Credential-related identifier detected; inspect for hard-coded secrets.'}
];
export async function analyzeToolArtifact(artifact){
  if(typeof artifact!=='string'||!artifact.trim()||artifact.length>30000)throw invalid('Artifact must contain 1–30000 characters');
  const digestBytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(artifact)));
  const sha256=Array.from(digestBytes,b=>b.toString(16).padStart(2,'0')).join('');
  const findings=STATIC_RULES.filter(rule=>rule.pattern.test(artifact)).map(({id,severity,message})=>({id,severity,message}));
  const lines=artifact.split(/\\r?\\n/).length;
  return {
    analyzer:'madsi-static-review-v1',
    artifact_sha256:sha256,
    artifact_bytes:new TextEncoder().encode(artifact).length,
    line_count:lines,
    findings,
    result:findings.some(item=>item.severity==='high')?'manual_review_required':findings.length?'review_recommended':'no_known_risky_patterns_detected',
    execution_enabled:false,
    note:'Static pattern screening only. This is not a security certification and does not execute or prove the artifact safe.'
  };
}
