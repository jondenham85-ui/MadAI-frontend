'use client';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useUser } from '@/context/UserContext';
import { apiRequest } from '@/services/auth';
import { getAccessToken } from '@/lib/supabase';
import { OWNER_COMMANDS, requestAgents, readRun, type Agent, type Run } from '@/lib/owner-agents.mjs';
type Registry = Record<string, { name: string; capabilities: string[] }>;
type Detail = { run: Run; events: unknown[] };
const explain = (error: unknown) => error instanceof Error ? error.message : 'Agent request failed';
async function agentRequest<T>(path: string, options: RequestInit = {}) {
  const token = await getAccessToken();
  if (!token) throw new Error('Invalid or expired session. Please sign in again.');
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);
  return requestAgents<T>(path, { ...options, headers });
}
export default function AgentCommandCenter() {
  const { user, loading } = useUser();
  const [verified, setVerified] = useState(false);
  const [registry, setRegistry] = useState<Registry>({});
  const [runs, setRuns] = useState<Run[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [agent, setAgent] = useState<Agent>('core');
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const requestId = useRef<string | null>(null);
  const refresh = useCallback(async () => {
    const result = await agentRequest<{ runs: unknown[] }>('/runs');
    if (!Array.isArray(result.runs)) throw new Error('Saved runs are unavailable');
    setRuns(result.runs.map(readRun));
  }, []);
  const inspect = useCallback(async (id: string) => {
    const result = await agentRequest<{run: unknown; events: unknown[]}>(`/runs/${id}`);
    if (!Array.isArray(result.events)) throw new Error('Execution logs are unavailable');
    setDetail({run: readRun(result.run), events: result.events});
  }, []);
  const connect = useCallback(async () => {
    setVerified(false); setError(''); setBusy(true);
    try {
      const isOwner = user?.role === 'OWNER' || user?.role === 'ADMIN';
      if (isOwner) await apiRequest('/admin/system');
      const response = await agentRequest<{agents: Registry}>('/registry');
      const required = isOwner ? ['core','research','code','website','audit','business','revenue','funnel','task','data','creative','video','automation','scheduler','monitoring','integration','repository','auth'] : ['auth'];
      if (!response.agents || required.some(key => !response.agents[key] || typeof response.agents[key].name !== 'string' || !Array.isArray(response.agents[key].capabilities))) throw new Error('The MADSI agent registry is incomplete');
      await refresh(); setRegistry(response.agents); setVerified(true);
    } catch (failure) { setError(explain(failure)); }
    finally { setBusy(false); }
  }, [refresh, user?.role]);
  useEffect(() => {
    setVerified(false); setRegistry({}); setRuns([]); setDetail(null);
    if (user) { setAgent(user.role === 'OWNER' || user.role === 'ADMIN' ? 'core' : 'auth'); void connect(); }
  }, [user?.id, user?.role, connect]);
  useEffect(() => {
    if (!verified || !detail || !['PENDING','QUEUED','RUNNING'].includes(detail.run.status)) return;
    let pending = false;
    const timer = setInterval(() => {
      if (pending) return;
      pending = true;
      void inspect(detail.run.id).catch(failure => setError(explain(failure))).finally(() => { pending = false; });
    }, 5000);
    return () => clearInterval(timer);
  }, [verified, detail?.run.id, detail?.run.status, inspect]);
  async function execute(id: string) {
    setBusy(true); setError('');
    try { await agentRequest(`/runs/${id}/execute`, {method:'POST',body:'{}'}); await inspect(id); await refresh(); }
    catch (failure) { setError(explain(failure)); await inspect(id).catch(() => undefined); }
    finally { setBusy(false); }
  }
  async function submit(event: FormEvent) {
    event.preventDefault(); if (!verified || busy || !prompt.trim()) return;
    setBusy(true); setError('');
    try {
      requestId.current ||= crypto.randomUUID();
      const result = await agentRequest<{run: unknown}>('/runs', {method:'POST',body:JSON.stringify({agent,prompt:prompt.trim(),requestId:requestId.current})});
      const run = readRun(result.run); requestId.current = null;
      setDetail({run,events:[]}); await refresh();
      if (['QUEUED','PENDING','FAILED'].includes(run.status)) await execute(run.id);
      else await inspect(run.id);
    } catch (failure) { setError(explain(failure)); }
    finally { setBusy(false); }
  }
  async function cancel(id: string) {
    setBusy(true); setError('');
    try { await agentRequest(`/runs/${id}/cancel`, {method:'POST',body:'{}'}); await inspect(id); await refresh(); }
    catch (failure) { setError(explain(failure)); }
    finally { setBusy(false); }
  }
  if (loading) return <main className="min-h-screen bg-black p-6 text-cyan-100" role="status">Restoring your account…</main>;
  if (!user) return <main className="min-h-screen bg-black p-6 text-cyan-100"><h1 className="text-3xl">Sign in to MADSI</h1><p>Sign in to access your Auth Agent.</p><a href="/login?next=/agents" className="underline">Sign in</a></main>;
  const isOwner = user.role === 'OWNER' || user.role === 'ADMIN';
  return <main className="min-h-screen bg-black p-4 text-cyan-100 sm:p-8"><div className="mx-auto max-w-6xl space-y-6">
    <header><p className="eyebrow">MADSI / {isOwner ? 'OWNER COMMAND CENTER' : 'ACCOUNT SUPPORT'}</p><h1 className="text-3xl font-bold text-cyan-300">{isOwner ? 'Agent commands and execution history' : 'MADSI Auth Agent'}</h1><p className="mt-2 max-w-2xl text-slate-300">{isOwner ? 'Coordinate the agent team and review saved execution history.' : 'Get help with your own sign-in, email confirmation, Google sign-in, session, and account access.'}</p><nav className="mt-3 flex flex-wrap gap-5"><a href="/synth" className="underline">Synth Console</a>{isOwner && <><a href="/admin" className="underline">Owner dashboard</a><a href="/automations" className="underline">Automation Studio</a></>}</nav></header>
    {error&&<p className="mad-error" role="alert">{error}</p>}
    {!verified?<section className="mad-card"><p>Waiting for server confirmation and the deployed agent registry.</p><button disabled={busy} onClick={()=>void connect()}>{busy?'Checking…':'Retry connection'}</button></section>:<>
      {isOwner ? <section className="mad-card"><h2 className="text-xl">Current execution boundaries</h2><p>The connected backend runs AI analysis, generates artifacts and persists run state and logs. Recurring workflows create approval-required runs. External actions such as email, payments, deployments, or modifying connected apps are not enabled.</p></section> : <section className="mad-card"><h2 className="text-xl">Privacy and safety</h2><p>The Auth Agent can inspect only the account profile details supplied to it for this signed-in session. It cannot change passwords, roles, plans, MFA, or provider settings. Never share passwords, one-time codes, recovery codes, or tokens in chat.</p></section>}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Available MADSI agents">{Object.entries(registry).map(([key, value])=><article className="mad-card" key={key}><h2>{value.name}</h2><p className="break-words text-sm">{value.capabilities.filter(item=>typeof item==='string').join(', ')}</p></article>)}</section>
      {isOwner && <section className="mad-card"><h2 className="text-xl">Owner command presets</h2><div className="mt-4 grid gap-3 sm:grid-cols-2">{OWNER_COMMANDS.map(command=><button type="button" key={command.id} disabled={busy} className="text-left" onClick={()=>{setAgent(command.agent);setPrompt(command.prompt);requestId.current=null;}}>{command.title}</button>)}</div><p className="mt-3 text-sm">Selecting a command fills the composer. Submitting runs only capabilities actually available on the backend; it does not grant new tool permissions.</p></section>}
      <form onSubmit={submit} className="mad-card space-y-4"><label className="block">Agent<select className="mt-2 block w-full rounded bg-slate-950 p-3" value={agent} disabled={busy} onChange={event=>{setAgent(event.target.value as Agent);requestId.current=null;}}>{Object.keys(registry).map(key=><option key={key} value={key}>{registry[key].name}</option>)}</select></label><label className="block">Directive<textarea className="mt-2 min-h-48 w-full rounded bg-slate-950 p-3" required maxLength={12000} value={prompt} disabled={busy} onChange={event=>{setPrompt(event.target.value);requestId.current=null;}}/></label><button disabled={busy||!prompt.trim()} type="submit">{busy?'Request in progress…':'Queue and run available agent capabilities'}</button></form>
      <section className="mad-card"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl">Saved executions</h2><button disabled={busy} onClick={()=>void refresh().catch(failure=>setError(explain(failure)))}>Refresh saved state</button></div>{runs.length===0?<p>No saved executions were returned.</p>:<ul className="mt-4 space-y-3">{runs.map(run=><li key={run.id} className="break-words border-b border-cyan-950 pb-3"><button disabled={busy} onClick={()=>void inspect(run.id).catch(failure=>setError(explain(failure)))}>{run.agent} · {run.status.replaceAll('_',' ')} · {run.id}</button><p>{run.prompt}</p></li>)}</ul>}</section>
      {detail&&<section className="mad-card space-y-3"><h2 className="text-xl">{detail.run.agent} · {detail.run.status.replaceAll('_',' ')}</h2><p className="break-all">Run ID: {detail.run.id}</p>{detail.run.error&&<p className="mad-error">{detail.run.error}</p>}<div className="flex flex-wrap gap-3">{['PENDING','QUEUED','FAILED'].includes(detail.run.status)&&<button disabled={busy} onClick={()=>void execute(detail.run.id)}>Run / bounded retry</button>}{['PENDING','QUEUED','RUNNING','WAITING_FOR_AUTHORIZATION'].includes(detail.run.status)&&<button disabled={busy} onClick={()=>void cancel(detail.run.id)}>Cancel saved execution</button>}<button disabled={busy} onClick={()=>void inspect(detail.run.id).catch(failure=>setError(explain(failure)))}>Refresh this run</button></div><h3>Stored result</h3><pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words text-sm">{detail.run.result===undefined||detail.run.result===null?'No stored result yet.':JSON.stringify(detail.run.result,null,2)}</pre><h3>Execution logs</h3><pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words text-sm">{JSON.stringify(detail.events,null,2)}</pre></section>}
    </>}
  </div></main>;
}
