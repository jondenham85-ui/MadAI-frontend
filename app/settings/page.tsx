'use client';
import {useEffect,useState} from 'react';
import {useRouter} from 'next/navigation';
import NexusWorkspace from '@/components/layout/NexusWorkspace';
import {useUser} from '@/context/UserContext';
import {logout} from '@/services/auth';
import {getAccessToken} from '@/lib/supabase';

const GITHUB_CONNECT_URL = 'https://rcetiocftggebqzfuncd.supabase.co/functions/v1/madsi-github-connect';
const SHOPIFY_CONNECT_URL = 'https://rcetiocftggebqzfuncd.supabase.co/functions/v1/madsi-shopify';

export default function SettingsPage(){
 const {user,loading,setUser}=useUser();
 const router=useRouter();
 const [signingOut,setSigningOut]=useState(false);
 const [connecting,setConnecting]=useState(false);
 const [githubConnected,setGithubConnected]=useState(false);
 const [githubMessage,setGithubMessage]=useState('');
 const [shopifySecret,setShopifySecret]=useState('');
 const [savingShopifySecret,setSavingShopifySecret]=useState(false);
 const [shopifyMessage,setShopifyMessage]=useState('');
 const [error,setError]=useState('');
 useEffect(()=>{if(!loading&&!user)router.replace('/login');},[loading,user,router]);
 useEffect(()=>{
  const status=new URLSearchParams(window.location.search).get('github');
  if(status==='connected')setGithubMessage('GitHub is connected. MADSI verified access to the selected MADSI frontend repository.');
  else if(status==='wrong_repository')setError('Install MADSI Publishing on only jondenham85-ui/MadAI-frontend, then try again.');
  else if(status==='wrong_permissions')setError('GitHub did not grant the required repository permissions. Reinstall MADSI Publishing with the requested permissions.');
  else if(status==='exchange_failed'||status==='secure_storage_failed'||status==='save_failed'||status==='verification_failed')setError('GitHub setup did not finish securely. Please try Connect GitHub again.');
  else if(status==='expired'||status==='invalid'||status==='setup_expired')setError('That GitHub setup link expired. Start again from this page.');
  else if(status==='setup_incomplete')setError('GitHub did not return a complete installation. Start again from this page.');
 },[]);
 useEffect(()=>{
  let active=true;
  async function loadGitHubStatus(){
   if(user?.role!=='OWNER')return;
   try{
    const token=await getAccessToken();if(!token)return;
    const response=await fetch(GITHUB_CONNECT_URL+'/status',{headers:{Authorization:'Bearer '+token},cache:'no-store'});
    const data=await response.json().catch(()=>({}));
    if(active&&response.ok&&data.connected){setGithubConnected(true);setGithubMessage('GitHub is connected to '+(data.connection?.repository_full_name||'the approved repository')+'.');}
   }catch{/* Settings remains usable if status lookup is temporarily unavailable. */}
  }
  if(!loading&&user)void loadGitHubStatus();
  return()=>{active=false;};
 },[user,loading]);
 async function handleConnectGitHub(){
  setConnecting(true);setError('');setGithubMessage('');
  try{
   const token=await getAccessToken();
   if(!token)throw new Error('Please sign in again before connecting GitHub.');
   const response=await fetch(GITHUB_CONNECT_URL+'/start',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},cache:'no-store'});
   const data=await response.json().catch(()=>({}));
   if(!response.ok||!data.registrationUrl||!data.manifest)throw new Error(data.error||'Could not start the secure GitHub connection.');
   const form=document.createElement('form');form.method='POST';form.action=data.registrationUrl;
   const manifest=document.createElement('input');manifest.type='hidden';manifest.name='manifest';manifest.value=JSON.stringify(data.manifest);
   form.appendChild(manifest);document.body.appendChild(form);form.submit();
  }catch(e){setError(e instanceof Error?e.message:'GitHub connection could not be started.');setConnecting(false);}
 }
 async function handleSaveShopifySecret(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  setSavingShopifySecret(true);setError('');setShopifyMessage('');
  try{
   const token=await getAccessToken();
   if(!token)throw new Error('Your MADSI session expired. Sign in again before saving the Shopify credential.');
   const response=await fetch(SHOPIFY_CONNECT_URL+'/save-secret',{
    method:'POST',
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({client_secret:shopifySecret}),
    cache:'no-store',
   });
   const data=await response.json().catch(()=>({}));
   if(!response.ok||data.saved!==true)throw new Error(data.error||'MADSI could not securely save the Shopify app secret.');
   setShopifySecret('');
   setShopifyMessage('Shopify app secret saved securely in Supabase Vault. Return to Business Center and retry the Shopify connection.');
  }catch(e){setError(e instanceof Error?e.message:'Could not save the Shopify app secret securely.');}
  finally{setSavingShopifySecret(false);}
 }
 async function handleSignOut(){
  setSigningOut(true);setError('');
  try{await logout();setUser(null);router.replace('/login');}
  catch(e){setError(e instanceof Error?e.message:'Could not sign out. Please try again.');setSigningOut(false);}
 }
 if(loading||!user)return <main className="nx-content"><p className="nx-settings-muted">Checking your MADSI account…</p></main>;
 const canManageIntegrations=user.role==='OWNER'||user.role==='ADMIN';
 return <NexusWorkspace><section className="nx-settings">
  <div className="nx-settings-heading"><div><small>ACCOUNT CONTROL</small><h1>Settings</h1><p>Manage your account details and access to MADSI.</p></div><span>PERSONAL WORKSPACE</span></div>
  <section className="nx-settings-card"><div className="nx-settings-card-title"><span>01 / PROFILE</span><h2>Your account</h2><p>Your current MADSI identity.</p></div><dl><div><dt>Name</dt><dd>{user.name||'Not provided'}</dd></div><div><dt>Email</dt><dd>{user.email}</dd></div><div><dt>Account role</dt><dd>{user.role||'Member'}</dd></div></dl></section>
  <section className="nx-settings-card"><div className="nx-settings-card-title"><span>02 / PLAN</span><h2>Subscription</h2><p>Your current account plan.</p></div><div className="nx-plan-row"><div><small>CURRENT PLAN</small><strong>{user.plan||'Free'}</strong></div><a href="/pricing">View plans <b>↗</b></a></div></section>
  {canManageIntegrations&&<section className="nx-settings-card">
   <div className="nx-settings-card-title"><span>03 / SHOPIFY CREDENTIALS</span><h2>Secure Shopify app secret</h2><p>Enter the app client secret from your Shopify app settings. MADSI sends it directly to its authenticated Supabase function and stores it in Supabase Vault. It is never displayed again.</p></div>
   <form onSubmit={handleSaveShopifySecret} className="space-y-3">
    <label htmlFor="madsi-shopify-client-secret" className="block text-sm font-medium text-cyan-100">Shopify app client secret</label>
    <input id="madsi-shopify-client-secret" name="client_secret" type="password" value={shopifySecret} onChange={event=>setShopifySecret(event.target.value)} autoComplete="new-password" required minLength={16} maxLength={512} spellCheck={false} className="w-full rounded-lg border border-cyan-800 bg-slate-950 px-4 py-3 text-cyan-50 outline-none focus:border-teal-400" placeholder="Paste Shopify app client secret" />
    <button type="submit" disabled={savingShopifySecret||shopifySecret.trim().length<16} className="rounded-lg bg-teal-400 px-4 py-2.5 text-sm font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60">{savingShopifySecret?'Saving securely…':'Save Shopify app secret'}</button>
   </form>
   {shopifyMessage&&<p role="status" className="mt-3 text-sm text-teal-300">{shopifyMessage}</p>}
   <p className="nx-settings-foot">Only MADSI owners and admins can use this form. Do not send the secret in chat, email, or a support message. Saving it does not change your Shopify permissions or existing store access token.</p>
  </section>}
  {canManageIntegrations&&<section className="nx-settings-card"><div className="nx-settings-card-title"><span>04 / PUBLISHING</span><h2>{githubConnected?'GitHub connected':'Connect GitHub'}</h2><p>Give MADSI narrowly scoped access to the MADSI frontend repository so it can prepare and publish verified project updates.</p></div><button type="button" onClick={handleConnectGitHub} disabled={connecting}>{connecting?'Opening secure GitHub setup…':githubConnected?'Reconnect GitHub':'Connect GitHub'}</button>{githubMessage&&<p role="status">{githubMessage}</p>}<p className="nx-settings-foot">GitHub will ask you to create MADSI Publishing and install it on only jondenham85-ui/MadAI-frontend. MADSI will keep production protected and require validation before publishing.</p></section>}
  {canManageIntegrations&&<section className="nx-settings-card"><div className="nx-settings-card-title"><span>05 / SOCIAL</span><h2>Facebook Page integration</h2><p>Connect your Facebook Business Page, review Page insights, and prepare posts that require your explicit approval.</p></div><a href="/settings/integrations/facebook" className="inline-flex rounded-lg border border-cyan-700 px-4 py-3 text-sm font-semibold text-cyan-100 hover:bg-cyan-950">Open Facebook integration ↗</a><p className="nx-settings-foot">MADSI will never publish a Page post without a saved, one-time approval from an owner.</p></section>}
  <section className="nx-settings-card nx-settings-security"><div className="nx-settings-card-title"><span>06 / SECURITY</span><h2>Session access</h2><p>Sign out of this device when you are finished.</p></div><button type="button" onClick={handleSignOut} disabled={signingOut}>{signingOut?'Signing out…':'Sign out of MADSI'}</button>{error&&<p role="alert">{error}</p>}</section>
  <p className="nx-settings-foot">Profile and subscription details are shown from your existing account. Changes to billing and account credentials are not available on this screen.</p>
 </section></NexusWorkspace>;
}
