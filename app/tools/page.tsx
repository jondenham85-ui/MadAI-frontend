'use client';
import { useCallback,useEffect,useState,type FormEvent } from 'react';
import { useUser } from '@/context/UserContext';
import NexusWorkspace from '@/components/layout/NexusWorkspace';
import { getAccessToken } from '@/lib/supabase';
import { requestAgents } from '@/lib/owner-agents.mjs';

type Tool={id:string;slug:string;name:string;description:string;version:number;status:string;input_schema:unknown;output_schema:unknown;artifact:string;test_report:unknown;created_at:string;updated_at:string};
const blankSchema=JSON.stringify({type:'object',properties:{},additionalProperties:false},null,2);
const explain=(e:unknown)=>e instanceof Error?e.message:'Tool request failed';
export default function ToolBuilderPage(){
 const {user,loading}=useUser();
 const [items,setItems]=useState<Tool[]>([]);
 const [slug,setSlug]=useState('');const [name,setName]=useState('');const [description,setDescription]=useState('');
 const [artifact,setArtifact]=useState('');const [inputSchema,setInputSchema]=useState(blankSchema);const [outputSchema,setOutputSchema]=useState(blankSchema);
 const [busy,setBusy]=useState('');const [error,setError]=useState('');const [notice,setNotice]=useState('');const [stageInput,setStageInput]=useState('{}');const [stageResult,setStageResult]=useState('');
 const request=useCallback(async<T,>(path:string,method='GET',body?:unknown)=>{
  const token=await getAccessToken();if(!token)throw new Error('Your session has expired. Please sign in again.');
  return requestAgents<T>(path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 },[]);
 const refresh=useCallback(async()=>{const result=await request<{tools:Tool[]}>('/tools');setItems(Array.isArray(result.tools)?result.tools:[]);},[request]);
 useEffect(()=>{if(user?.role==='OWNER')void refresh().catch(e=>setError(explain(e)));},[user?.id,user?.role,refresh]);
 async function create(e:FormEvent){
  e.preventDefault();setBusy('create');setError('');setNotice('');
  try{
   let input:unknown,output:unknown;
   try{input=JSON.parse(inputSchema);output=JSON.parse(outputSchema);}catch{throw new Error('Input and output schemas must be valid JSON.');}
   if(!input||typeof input!=='object'||Array.isArray(input)||!output||typeof output!=='object'||Array.isArray(output))throw new Error('Each schema must be a JSON object.');
   const result=await request<{tool:Tool;message:string}>('/tools','POST',{slug,name,description,version:1,inputSchema:input,outputSchema:output,artifact,testReport:{status:'not_run',note:'No sandbox execution has been performed.'}});
   setNotice(result.message);setSlug('');setName('');setDescription('');setArtifact('');await refresh();
  }catch(e){setError(explain(e));}finally{setBusy('');}
 }
 async function action(id:string,verb:'approve'|'disable'|'analyze'|'stage'){
  setBusy(id);setError('');setNotice('');
  try{let body:unknown={};if(verb==='stage'){try{body=JSON.parse(stageInput);}catch{throw new Error('Staging input must be valid JSON.');}}const result=await request<{message?:string;analysis?:{result:string;artifact_sha256:string;findings:Array<{id:string;severity:string;message:string}>};result?:unknown;mode?:string}>('/tools/'+id+'/'+verb,'POST',body);if(verb==='stage'){setStageResult(JSON.stringify(result.result,null,2));setNotice('First-party integration readiness checked. No generated code was executed.');}else setNotice(result.message||('Static review: '+result.analysis?.result+' · SHA-256 '+result.analysis?.artifact_sha256));await refresh();}
  catch(e){setError(explain(e));}finally{setBusy('');}
 }
 if(loading)return <main className="min-h-screen bg-[#031b1e] p-6 text-teal-100">Loading MADSI…</main>;
 if(!user)return <main className="min-h-screen bg-[#031b1e] p-6 text-teal-100"><h1 className="text-2xl">Sign in to MADSI</h1><a className="underline" href="/login?next=/tools">Sign in</a></main>;
 if(user.role!=='OWNER')return <main className="min-h-screen bg-[#031b1e] p-6 text-teal-100"><h1 className="text-2xl">Owner access required</h1><p className="mt-2">Tool proposals and approvals are restricted to MADSI owners.</p><a className="mt-4 inline-block underline" href="/">Return to MADSI</a></main>;
 return <NexusWorkspace><main className="mx-auto max-w-6xl space-y-6 p-4 text-teal-50 sm:p-8">
  <header><p className="text-xs tracking-[.25em] text-teal-300">MADSI / SELF-BUILDING PLATFORM</p><h1 className="mt-2 text-3xl font-bold text-teal-200">Tool Builder</h1><p className="mt-2 max-w-3xl text-teal-100/75">Create a reviewed proposal for a new MADSI capability. Farmers can prepare tool artifacts; an owner reviews them before integration.</p><nav className="mt-3 flex flex-wrap gap-4 text-sm underline"><a href="/agents">Farmer Command Center</a><a href="/admin">Owner dashboard</a><a href="/automations">Automation Studio</a></nav></header>
  {error&&<p role="alert" className="rounded-xl border border-red-400/40 bg-red-950/40 p-3 text-red-200">{error}</p>}
  {notice&&<p role="status" className="rounded-xl border border-teal-400/30 bg-teal-950/40 p-3 text-teal-100">{notice}</p>}
  <section className="rounded-2xl border border-teal-400/20 bg-[#062629] p-5"><h2 className="text-xl font-semibold">Propose a tool</h2><p className="mt-1 text-sm text-teal-100/70">Provide a name, purpose, JSON input/output contracts, and source artifact. Save a draft, run a static review, then prepare it for integration as a trusted first-party MADSI capability. Generated code is never executed directly.</p>
   <form onSubmit={create} className="mt-4 grid gap-4 sm:grid-cols-2">
    <label className="text-sm">Tool slug<input required pattern="[a-z][a-z0-9-]{1,47}" maxLength={48} value={slug} onChange={e=>setSlug(e.target.value.toLowerCase())} placeholder="example-tool" className="mt-1 block w-full rounded-lg border border-teal-400/20 bg-[#031b1e] p-3 text-base"/></label>
    <label className="text-sm">Tool name<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)} className="mt-1 block w-full rounded-lg border border-teal-400/20 bg-[#031b1e] p-3 text-base"/></label>
    <label className="text-sm sm:col-span-2">What should it do?<textarea required maxLength={1200} rows={3} value={description} onChange={e=>setDescription(e.target.value)} className="mt-1 block w-full rounded-lg border border-teal-400/20 bg-[#031b1e] p-3 text-base"/></label>
    <label className="text-sm">Input schema (JSON)<textarea required rows={8} value={inputSchema} onChange={e=>setInputSchema(e.target.value)} className="mt-1 block w-full rounded-lg border border-teal-400/20 bg-[#031b1e] p-3 font-mono text-xs"/></label>
    <label className="text-sm">Output schema (JSON)<textarea required rows={8} value={outputSchema} onChange={e=>setOutputSchema(e.target.value)} className="mt-1 block w-full rounded-lg border border-teal-400/20 bg-[#031b1e] p-3 font-mono text-xs"/></label>
    <label className="text-sm sm:col-span-2">Source artifact<textarea required maxLength={30000} rows={12} value={artifact} onChange={e=>setArtifact(e.target.value)} placeholder="Proposed source code or implementation artifact…" className="mt-1 block w-full rounded-lg border border-teal-400/20 bg-[#031b1e] p-3 font-mono text-xs"/></label>
    <div className="sm:col-span-2"><button disabled={busy!==''||!slug.trim()||!name.trim()||!description.trim()||!artifact.trim()} className="rounded-lg bg-teal-300 px-5 py-3 font-semibold text-[#031b1e] disabled:opacity-50">{busy==='create'?'Saving draft…':'Save tool proposal'}</button></div>
   </form>
  </section>
  <section className="space-y-3"><div className="flex items-center justify-between gap-3"><h2 className="text-xl font-semibold">Tool registry</h2><button disabled={busy!==''} onClick={()=>void refresh().catch(e=>setError(explain(e)))} className="rounded-lg border border-teal-400/30 px-3 py-2 text-sm">Refresh</button></div>
   {items.length===0?<p className="rounded-xl border border-teal-400/20 bg-[#062629] p-5 text-teal-100/70">No tool proposals found. New proposals will appear here.</p>:items.map(tool=><article key={tool.id} className="rounded-xl border border-teal-400/20 bg-[#062629] p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-semibold">{tool.name}</h3><p className="text-xs text-teal-100/60">{tool.slug} · v{tool.version} · {tool.status}</p><p className="mt-2 text-sm">{tool.description}</p></div><div className="flex flex-wrap gap-2"><button disabled={busy!==''} onClick={()=>void action(tool.id,'analyze')} className="rounded-lg border border-cyan-300/40 px-3 py-2 text-sm">{busy===tool.id?'Working…':'Run static review'}</button>{tool.status==='approved'&&<button disabled={busy!==''} onClick={()=>void action(tool.id,'stage')} className="rounded-lg bg-cyan-300 px-3 py-2 text-sm font-semibold text-[#031b1e]">{busy===tool.id?'Checking readiness…':'Check first-party readiness'}</button>}{tool.status==='draft'&&<button disabled={busy!==''} onClick={()=>void action(tool.id,'approve')} className="rounded-lg bg-teal-300 px-3 py-2 text-sm font-semibold text-[#031b1e]">Approve for integration review</button>}{tool.status!=='disabled'&&<button disabled={busy!==''} onClick={()=>void action(tool.id,'disable')} className="rounded-lg border border-teal-300/40 px-3 py-2 text-sm">Disable</button>}</div></div>{tool.status==='approved'&&<div className="mt-4 space-y-2"><label className="block text-sm text-teal-100/80">Staging input (JSON)<textarea rows={4} value={stageInput} onChange={e=>setStageInput(e.target.value)} className="mt-1 block w-full rounded-lg border border-cyan-300/20 bg-[#031b1e] p-3 font-mono text-xs"/></label>{stageResult&&<pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-[#031b1e] p-3 text-xs">{stageResult}</pre>}</div>}<details className="mt-3"><summary className="cursor-pointer text-sm text-teal-200">Inspect artifact and contracts</summary><pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-[#031b1e] p-3 text-xs">{tool.artifact}</pre><pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-[#031b1e] p-3 text-xs">{JSON.stringify({input:tool.input_schema,output:tool.output_schema,test:tool.test_report},null,2)}</pre></details></article>)}
  </section>
  <aside className="rounded-xl border border-amber-300/20 bg-amber-950/20 p-4 text-sm text-amber-100/80"><strong>Safety boundary:</strong> Owner-approved proposals with a matching clean static review can be tested only through the separate isolated staging runner. The runner receives no MADSI, Supabase, Stripe, or provider secrets and has outbound networking disabled. Inputs and outputs are checked against the approved JSON contracts and each staging attempt is audited. This is not customer execution: tools are not installed, published, or available to other accounts. Static review is not a security certification; production release still requires adversarial tests, rollback verification, and separate release approval.</aside>
 </main></NexusWorkspace>;
}
