'use client';
import { useEffect, useState } from 'react';
import Header from '@/components/layout/Header';

const DOWNLOAD_ENDPOINT = 'https://rcetiocftggebqzfuncd.supabase.co/functions/v1/madsi-api/digital/download';

export default function StarterKitCompletePage() {
  const [status, setStatus] = useState<'checking'|'waiting'|'ready'|'pending'|'error'>('checking');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const sessionId = new URLSearchParams(window.location.search).get('session_id') || '';
    if (!/^cs_live_[A-Za-z0-9_]+$/.test(sessionId)) {
      setStatus('error');
      return;
    }
    let stopped = false;
    const run = async () => {
      for (let attempt = 0; attempt < 40 && !stopped; attempt++) {
        try {
          const response = await fetch(DOWNLOAD_ENDPOINT + '?session_id=' + encodeURIComponent(sessionId), { cache: 'no-store' });
          if (response.ok) {
            setStatus('ready');
            window.location.assign(DOWNLOAD_ENDPOINT + '?session_id=' + encodeURIComponent(sessionId));
            return;
          }
          if (response.status !== 409 && response.status < 500) {
            setStatus('error');
            return;
          }
        } catch {
          // A brief network interruption is retried below.
        }
        if (!stopped) {
          setStatus('waiting');
          await new Promise(resolve => setTimeout(resolve, 1500));
        }
      }
      if (!stopped) setStatus('pending');
    };
    run();
    return () => { stopped = true; };
  }, [retry]);

  return <><Header/><main className="mad-main" style={{maxWidth:760,paddingTop:70,paddingBottom:100}}>
    <section style={{background:'linear-gradient(135deg,#031b1e,#0b5552)',border:'1px solid #1a7770',borderRadius:24,padding:'clamp(28px,6vw,54px)',color:'#f4fffd',textAlign:'center'}}>
      <p style={{color:'#70e5d3',fontSize:12,fontWeight:800,letterSpacing:'.2em'}}>MADSI / ORDER CONFIRMATION</p>
      <h1 style={{fontSize:'clamp(34px,6vw,52px)',lineHeight:1.08,margin:'18px 0'}}>Thanks for your purchase.</h1>
      {status==='checking'||status==='waiting'?<>
        <p style={{fontSize:18,color:'#d5eeea',lineHeight:1.65}}>Stripe is confirming your payment. Keep this page open—we’ll unlock your Business Starter Kit as soon as the payment confirmation arrives.</p>
        <div role="status" aria-live="polite" style={{display:'inline-flex',alignItems:'center',gap:10,marginTop:22,padding:'12px 18px',borderRadius:999,background:'#ffffff14',color:'#aaf3e7'}}>◌ Verifying secure payment…</div>
      </>:null}
      {status==='ready'?<p role="status" style={{fontSize:18,color:'#d5eeea'}}>Payment verified. Opening your download…</p>:null}
      {status==='pending'?<>
        <p style={{fontSize:18,color:'#d5eeea',lineHeight:1.65}}>Your payment may still be processing. Your order is not lost. Refresh this page in a moment to check again, and keep your Stripe receipt.</p>
        <button onClick={()=>{setStatus('checking');setRetry(value=>value+1)}} style={{marginTop:20,padding:'13px 22px',border:0,borderRadius:999,background:'#28d9c3',color:'#042629',fontWeight:800,cursor:'pointer'}}>Check my download again</button>
      </>:null}
      {status==='error'?<>
        <p style={{fontSize:18,color:'#d5eeea',lineHeight:1.65}}>We couldn’t verify this checkout session. If you completed payment, keep your Stripe receipt and contact MADSI support through the website.</p>
      </>:null}
      <p style={{fontSize:12,color:'#a8d6ce',marginTop:28}}>One-time purchase · Secure digital delivery · No subscription</p>
    </section>
  </main></>;
}
