export class ApiFault extends Error {
  constructor(status,message,extra={}){super(message);this.name='ApiFault';this.status=status;this.payload={error:message,...extra};}
}
const fail=(status,message,extra)=>{throw new ApiFault(status,message,extra);};
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));

export async function askAI({getEnv,fetchImpl=fetch,...input}){
  let baseUrl=getEnv('SUPABASE_URL')||'';
  while(baseUrl.endsWith('/')) baseUrl=baseUrl.slice(0,-1);
  const apiKey=getEnv('SUPABASE_PUBLISHABLE_KEY')||getEnv('SUPABASE_ANON_KEY');
  const authorization=input.authorization;
  const token=typeof authorization==='string'&&authorization.startsWith('Bearer ')?authorization.slice(7):'';
  if(!baseUrl||!apiKey)fail(503,'MADSI core API connection is not configured',{code:'MADSI_CORE_API_NOT_CONFIGURED'});
  if(token.split('.').length!==3||token.split('.').some(part=>!part))fail(401,'Agent inference authorization is incomplete',{code:'MADSI_INFERENCE_AUTH_REQUIRED'});
  if(typeof input.prompt!=='string'||!input.prompt.trim())fail(400,'Agent directive is empty',{code:'MADSI_AGENT_PROMPT_INVALID'});
  if(input.prompt.length>16000)fail(400,'Agent request exceeds the shared MADSI Core prompt limit',{code:'MADSI_AGENT_PROMPT_TOO_LARGE',promptChars:input.prompt.length,maxPromptChars:16000});
  const requestTimeoutMs=Number.isFinite(input.requestTimeoutMs)?Math.max(5000,Math.min(110000,Math.trunc(input.requestTimeoutMs))):110000;
  const maxWaitMs=Number.isFinite(input.maxWaitMs)?Math.max(5000,Math.min(190000,Math.trunc(input.maxWaitMs))):190000;
  const requestKey=crypto.randomUUID();
  const startedAt=Date.now();
  let response;
  try{
    response=await fetchImpl(baseUrl+'/functions/v1/madsi-api/api/tasks',{
      method:'POST',
      headers:{'Content-Type':'application/json','apikey':apiKey,'Authorization':authorization,'Idempotency-Key':requestKey,'Accept':'application/json'},
      body:JSON.stringify({prompt:input.prompt,build:false}),
      signal:AbortSignal.timeout(requestTimeoutMs),
      cache:'no-store'
    });
  }catch(error){
    const durationMs=Date.now()-startedAt;
    const timedOut=error?.name==='AbortError'||error?.name==='TimeoutError';
    console.error('MADSI_AGENT_INFERENCE_TRANSPORT_FAILED',{requestKey,durationMs,errorName:typeof error?.name==='string'?error.name:'Error',timedOut});
    if(timedOut)fail(504,'MADSI central intelligence timed out',{code:'MADSI_MODEL_TIMEOUT',stage:'api_transport',durationMs,requestKey});
    fail(503,'MADSI central intelligence is temporarily unavailable',{code:'MADSI_MODEL_UNAVAILABLE',stage:'api_transport',durationMs,requestKey});
  }
  let data=await response.json().catch(()=>({}));
  const responseCode=typeof data?.code==='string'?data.code:'MADSI_CORE_API_FAILED';
  if(!response.ok){
    const durationMs=Date.now()-startedAt;
    console.error('MADSI_AGENT_INFERENCE_REJECTED',{requestKey,durationMs,httpStatus:response.status,code:responseCode});
    fail(response.status>=500?503:response.status,typeof data?.error==='string'?data.error:'MADSI central intelligence request failed',{code:responseCode,stage:'api_response',upstreamStatus:response.status,durationMs,requestKey});
  }
  if(response.status===202&&typeof data?.job?.id==='string'){
    const jobId=data.job.id;
    const deadline=Date.now()+maxWaitMs;
    let completed=false;
    let pollFailureCount=0;
    while(Date.now()<deadline){
      let poll;
      try{
        poll=await fetchImpl(baseUrl+'/functions/v1/madsi-api/api/tasks/'+encodeURIComponent(jobId),{
          method:'GET',
          headers:{'apikey':apiKey,'Authorization':authorization,'Accept':'application/json'},
          signal:AbortSignal.timeout(Math.max(1000,Math.min(10000,deadline-Date.now()))),
          cache:'no-store'
        });
      }catch(error){
        const timedOut=error?.name==='AbortError'||error?.name==='TimeoutError';
        pollFailureCount++;
        console.warn('MADSI_AGENT_TASK_POLL_RETRY',{requestKey,pollFailureCount,failure:timedOut?'poll_timeout':'poll_transport_error'});
        if(pollFailureCount>3){
          if(timedOut)fail(504,'MADSI task status checks repeatedly timed out',{code:'MADSI_TASK_STATUS_TIMEOUT',stage:'task_poll',requestKey});
          fail(503,'MADSI task status is temporarily unavailable',{code:'MADSI_TASK_STATUS_UNAVAILABLE',stage:'task_poll',requestKey});
        }
        await wait(Math.min(250*2**(pollFailureCount-1),2000,Math.max(0,deadline-Date.now())));
        continue;
      }
      if(poll.status===429||poll.status>=500){
        pollFailureCount++;
        console.warn('MADSI_AGENT_TASK_POLL_RETRY',{requestKey,pollFailureCount,failure:'poll_http_transient',httpStatus:poll.status});
        if(pollFailureCount>3)fail(503,'MADSI task status is temporarily unavailable',{code:'MADSI_TASK_STATUS_UNAVAILABLE',stage:'task_poll',upstreamStatus:poll.status,requestKey});
        const retryAfter=Number(poll.headers?.get?.('retry-after'));
        const backoff=Number.isFinite(retryAfter)&&retryAfter>0?Math.min(retryAfter*1000,2000):Math.min(250*2**(pollFailureCount-1),2000);
        await wait(Math.min(backoff,Math.max(0,deadline-Date.now())));
        continue;
      }
      const state=await poll.json().catch(()=>({}));
      if(!poll.ok)fail(poll.status,typeof state?.error==='string'?state.error:'MADSI task status request failed',{code:typeof state?.code==='string'?state.code:'MADSI_TASK_STATUS_FAILED',stage:'task_poll',upstreamStatus:poll.status,requestKey});
      pollFailureCount=0;
      const job=state?.job;
      if(job?.status==='completed'&&typeof job?.result?.answer==='string'&&job.result.answer.trim()){
        data=job.result;
        completed=true;
        break;
      }
      if(job?.status==='failed')fail(Number.isInteger(job.errorStatus)&&job.errorStatus>=400?job.errorStatus:503,typeof job.errorMessage==='string'?job.errorMessage:'MADSI could not complete the queued task',{code:typeof job.errorCode==='string'?job.errorCode:'MADSI_TASK_FAILED',stage:'task_execution',requestKey});
      if(!job||!['queued','processing'].includes(job.status))fail(502,'MADSI returned an invalid task status',{code:'MADSI_TASK_STATUS_INVALID',stage:'task_poll',requestKey});
      await wait(Math.min(1000,Math.max(0,deadline-Date.now())));
    }
    if(!completed)fail(504,'MADSI task is still processing. Refresh its saved status before retrying.',{code:'MADSI_TASK_TIMEOUT',stage:'task_poll',requestKey});
  }
  if(typeof data?.answer!=='string'||!data.answer.trim()){
    const durationMs=Date.now()-startedAt;
    console.error('MADSI_AGENT_INFERENCE_EMPTY',{requestKey,durationMs,httpStatus:response.status,responseKeys:data&&typeof data==='object'?Object.keys(data).slice(0,12):[]});
    fail(502,'MADSI central intelligence returned an empty response',{code:'MADSI_MODEL_EMPTY_RESPONSE',stage:'api_payload',upstreamStatus:response.status,durationMs,requestKey});
  }
  const durationMs=Date.now()-startedAt;
  console.info('MADSI_AGENT_INFERENCE_ACCEPTED',{requestKey,durationMs,httpStatus:response.status,answerChars:data.answer.length});
  return data.answer.trim();
}
