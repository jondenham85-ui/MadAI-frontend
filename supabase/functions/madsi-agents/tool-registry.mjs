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
  validateJsonSchemaDefinition(input.inputSchema,'$.input');
  validateJsonSchemaDefinition(input.outputSchema,'$.output');
  if(typeof input.artifact!=='string'||!input.artifact.trim()||input.artifact.length>30000)throw invalid('Tool artifact must contain 1–30000 characters');
  const testReport=input.testReport&&typeof input.testReport==='object'&&!Array.isArray(input.testReport)?input.testReport:{status:'not_run'};
  let reportSize;
  try{reportSize=JSON.stringify(testReport).length}catch{throw invalid('Test report must be valid JSON data')}
  if(reportSize>8000)throw invalid('Test report must be no larger than 8 KB');
  return {slug,name:input.name.trim(),description:input.description.trim(),version:input.version,input_schema:input.inputSchema,output_schema:input.outputSchema,artifact:input.artifact,test_report:testReport};
}

const STATIC_RULES=[
  {id:'dynamic-code',pattern:/\b(?:eval|Function)\s*\(/,severity:'high',message:'Dynamic code evaluation detected.'},
  {id:'dynamic-import',pattern:/\bimport\s*\(/,severity:'high',message:'Dynamic imports require manual dependency review.'},
  {id:'network-access',pattern:/\b(?:fetch|WebSocket|XMLHttpRequest|EventSource)\b/,severity:'high',message:'Network-capable API reference detected.'},
  {id:'runtime-process',pattern:/\b(?:process|Deno|Bun|child_process|execSync|spawn)\b/,severity:'high',message:'Host or process runtime reference detected.'},
  {id:'filesystem',pattern:/\b(?:readFile|writeFile|openSync|localStorage|indexedDB)\b/,severity:'medium',message:'Storage or filesystem API reference detected.'},
  {id:'credential-pattern',pattern:/\b(?:secret|api[_-]?key|access[_-]?token|password)\b/i,severity:'medium',message:'Credential-related identifier detected; inspect for hard-coded secrets.'}
];
export async function analyzeToolArtifact(artifact){
  if(typeof artifact!=='string'||!artifact.trim()||artifact.length>30000)throw invalid('Artifact must contain 1–30000 characters');
  const digestBytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(artifact)));
  const sha256=Array.from(digestBytes,b=>b.toString(16).padStart(2,'0')).join('');
  const findings=STATIC_RULES.filter(rule=>rule.pattern.test(artifact)).map(({id,severity,message})=>({id,severity,message}));
  const lines=artifact.split(/\r?\n/).length;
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


const SCHEMA_KEYS=new Set(['type','properties','required','additionalProperties','items','enum','minLength','maxLength','minimum','maximum','minItems','maxItems','description']);
const SCHEMA_TYPES=new Set(['object','array','string','number','integer','boolean','null']);

export function validateJsonSchemaDefinition(schema,path='$',depth=0){
  if(depth>12||!schema||typeof schema!=='object'||Array.isArray(schema))throw invalid(`Invalid JSON Schema at ${path}`);
  for(const key of Object.keys(schema))if(!SCHEMA_KEYS.has(key))throw invalid(`Unsupported JSON Schema keyword "${key}" at ${path}`);
  if(typeof schema.type!=='string'||!SCHEMA_TYPES.has(schema.type))throw invalid(`A supported schema type is required at ${path}`);
  if(schema.type==='object'){
    const properties=schema.properties??{};
    if(!properties||typeof properties!=='object'||Array.isArray(properties)||Object.keys(properties).length>64)throw invalid(`Invalid object properties at ${path}`);
    for(const [key,value] of Object.entries(properties)){
      if(!/^[A-Za-z_][A-Za-z0-9_-]{0,63}$/.test(key))throw invalid(`Invalid property name at ${path}`);
      validateJsonSchemaDefinition(value,`${path}.properties.${key}`,depth+1);
    }
    if(schema.required!==undefined&&(!Array.isArray(schema.required)||schema.required.length>64||schema.required.some(key=>typeof key!=='string'||!Object.hasOwn(properties,key))))throw invalid(`Invalid required list at ${path}`);
    if(schema.additionalProperties!==undefined&&typeof schema.additionalProperties!=='boolean')throw invalid(`additionalProperties must be boolean at ${path}`);
  }
  if(schema.type==='array'){
    if(!schema.items)throw invalid(`Array item schema is required at ${path}`);
    validateJsonSchemaDefinition(schema.items,`${path}.items`,depth+1);
  }
  if(schema.type==='string'){
    for(const key of ['minLength','maxLength'])if(schema[key]!==undefined&&(!Number.isInteger(schema[key])||schema[key]<0||schema[key]>16000))throw invalid(`Invalid ${key} at ${path}`);
    if(schema.minLength!==undefined&&schema.maxLength!==undefined&&schema.minLength>schema.maxLength)throw invalid(`Invalid string length bounds at ${path}`);
  }
  if(schema.type==='array'){
    for(const key of ['minItems','maxItems'])if(schema[key]!==undefined&&(!Number.isInteger(schema[key])||schema[key]<0||schema[key]>1000))throw invalid(`Invalid ${key} at ${path}`);
    if(schema.minItems!==undefined&&schema.maxItems!==undefined&&schema.minItems>schema.maxItems)throw invalid(`Invalid array bounds at ${path}`);
  }
  if(schema.type==='number'||schema.type==='integer'){
    for(const key of ['minimum','maximum'])if(schema[key]!==undefined&&typeof schema[key]!=='number')throw invalid(`Invalid ${key} at ${path}`);
    if(schema.minimum!==undefined&&schema.maximum!==undefined&&schema.minimum>schema.maximum)throw invalid(`Invalid numeric bounds at ${path}`);
  }
  if(schema.enum!==undefined&&(!Array.isArray(schema.enum)||schema.enum.length>100||schema.enum.some(value=>value===undefined)))throw invalid(`Invalid enum at ${path}`);
  return true;
}

export function validateJsonValue(schema,value,path='$',depth=0){
  if(depth>16)return `${path}: maximum nesting depth exceeded`;
  if(schema.enum!==undefined&&!schema.enum.some(item=>JSON.stringify(item)===JSON.stringify(value)))return `${path}: value is not an allowed enum member`;
  const type=schema.type;
  const matches=type==='null'?value===null:type==='object'?value!==null&&typeof value==='object'&&!Array.isArray(value):type==='array'?Array.isArray(value):type==='integer'?Number.isSafeInteger(value):type==='number'?typeof value==='number'&&Number.isFinite(value):type==='string'?typeof value==='string':type==='boolean'?typeof value==='boolean':false;
  if(!matches)return `${path}: expected ${type}`;
  if(type==='object'){
    const keys=Object.keys(value),properties=schema.properties??{};
    for(const key of schema.required??[])if(!Object.hasOwn(value,key))return `${path}.${key}: required property missing`;
    if(schema.additionalProperties===false&&keys.some(key=>!Object.hasOwn(properties,key)))return `${path}: additional property is not allowed`;
    for(const key of keys)if(Object.hasOwn(properties,key)){const error=validateJsonValue(properties[key],value[key],`${path}.${key}`,depth+1);if(error)return error;}
  }else if(type==='array'){
    if(schema.minItems!==undefined&&value.length<schema.minItems)return `${path}: too few items`;
    if(schema.maxItems!==undefined&&value.length>schema.maxItems)return `${path}: too many items`;
    for(let i=0;i<value.length;i++){const error=validateJsonValue(schema.items,value[i],`${path}[${i}]`,depth+1);if(error)return error;}
  }else if(type==='string'){
    if(schema.minLength!==undefined&&value.length<schema.minLength)return `${path}: string is too short`;
    if(schema.maxLength!==undefined&&value.length>schema.maxLength)return `${path}: string is too long`;
  }else if(type==='number'||type==='integer'){
    if(schema.minimum!==undefined&&value<schema.minimum)return `${path}: number is below minimum`;
    if(schema.maximum!==undefined&&value>schema.maximum)return `${path}: number exceeds maximum`;
  }
  return null;
}
