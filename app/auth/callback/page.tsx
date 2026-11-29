'use client';

import {useEffect,useState} from 'react';
import {useUser} from '@/context/UserContext';
import {getCurrentUser} from '@/services/auth';
import {buildPricingCheckoutUrl} from '@/lib/billingCheckout';
import {completeGoogleOAuth,takeGoogleOAuthCheckoutIntent} from '@/lib/supabase';

export default function GoogleAuthCallbackPage(){
  const {setUser}=useUser();
  const [message,setMessage]=useState('Completing Google sign-in…');
  useEffect(()=>{
    let active=true;
    async function finish(){
      try{
        const params=new URLSearchParams(window.location.search);
        const error=params.get('error_description')||params.get('error');
        if(error) throw new Error(error);
        const code=params.get('code')||'';
        const state=params.get('state')||'';
        if(!code) throw new Error('Google did not return an authorization code. Please try again.');
        await completeGoogleOAuth(code,state);
        const user=await getCurrentUser();
        if(!user) throw new Error('Your Google account signed in, but the MADSI profile is not ready yet. Please try signing in again.');
        setUser(user);
        const intent=new URLSearchParams(takeGoogleOAuthCheckoutIntent());
        const plan=intent.get('plan')||'';
        const interval=intent.get('interval')||'month';
        if(user.role==='OWNER'){window.location.replace('/admin');return;}
        if(['chat','tasks','premium','business_team','business_scale'].includes(plan)&&['month','year'].includes(interval)){
          window.location.replace(buildPricingCheckoutUrl(plan,interval));return;
        }
        window.location.replace('/');
      }catch(error){
        if(active)setMessage(error instanceof Error?error.message:'Google sign-in failed. Please return to login and try again.');
      }
    }
    void finish();
    return()=>{active=false;};
  },[setUser]);
  return <main className="mad-main mad-narrow"><section className="mad-card mad-form"><p className="eyebrow">MADSI / SECURE SIGN-IN</p><h1>Google sign-in</h1><p className="mad-muted" role="status">{message}</p><a href="/login">Return to sign in</a></section></main>;
}
