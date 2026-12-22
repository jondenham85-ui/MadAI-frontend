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
