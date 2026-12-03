'use client';
import { useCallback, useEffect, useState } from 'react';
import NexusWorkspace from '@/components/layout/NexusWorkspace';
import BusinessSalesPage from '@/components/business/BusinessSalesPage';
import CjSourcingPanel from '@/components/shopify/CjSourcingPanel';
import ShopifyDraftProductForm from '@/components/shopify/ShopifyDraftProductForm';
import { useUser } from '@/context/UserContext';
import { getAccessToken } from '@/lib/supabase';
import { businessLoginUrl, connectWithShopifySession, loadAppBridge, type ShopifyBridge } from '@/lib/shopify-embedded.mjs';

const SHOPIFY_URL = 'https://rcetiocftggebqzfuncd.supabase.co/functions/v1/madsi-shopify';
const SHOPIFY_API_KEY = process.env.NEXT_PUBLIC_SHOPIFY_API_KEY || '7b4d17e22675f2f9c7fb167bd0b955ab';
const IS_PREVIEW = process.env.NEXT_PUBLIC_MADSI_PREVIEW_MODE === 'true';
const SHOPIFY_ADMIN_URL = 'https://admin.shopify.com/store/uunwqe-eu/apps';
function hasShopifyLaunchContext() {
 const params = new URLSearchParams(window.location.search);
 return params.get('embedded') === '1' && Boolean(params.get('host')) && Boolean(params.get('shop'));
}
function isShopifyContext() { return window.self !== window.top || hasShopifyLaunchContext(); }
type Connection = { shop_domain: string; shop_name: string | null; granted_scopes: string[]; status: string; last_verified_at: string | null };
type Product = { id: string; title: string; status: string; vendor: string; totalInventory: number; variants?: { nodes: { title: string; price: string; inventoryQuantity: number }[] } };
type Order = { id: string; name: string; createdAt: string; displayFinancialStatus: string; displayFulfillmentStatus: string; totalPriceSet: { shopMoney: { amount: string; currencyCode: string } } };
export default function BusinessPage() {
 const { user, loading } = useUser();
 const [connection,setConnection] = useState<Connection|null>(null);
 const [products,setProducts] = useState<Product[]>([]);
 const [orders,setOrders] = useState<Order[]>([]);
 const [busy,setBusy] = useState(false);
 const [error,setError] = useState('');
 const [notice,setNotice] = useState('');
 const [bridge,setBridge] = useState<ShopifyBridge|null>(null);
 const [embedded,setEmbedded] = useState(false);
 const [bridgeError,setBridgeError] = useState('');
 const [reauthorizationRequired,setReauthorizationRequired] = useState(false);
 const [autoReconnectStarted,setAutoReconnectStarted] = useState(false);
 const [tab,setTab] = useState<'products'|'orders'>('products');
 const owner = user?.role === 'OWNER' || user?.role === 'ADMIN';
 useEffect(()=>{
  // Shopify's embedded Business Center must authenticate the MADSI owner
  // before showing store controls. Preserve Shopify's iframe context so the
  // sign-in form can return to this exact embedded page after login.
  if(loading||user)return;
  window.location.replace(businessLoginUrl(window.location.search,isShopifyContext()));
 },[loading,user]);
 const request = useCallback(async (path:string, method:'GET'|'POST'='GET', shopifyIdToken?:string) => {
  if(IS_PREVIEW) return path==='/status' ? {connected:false,connection:null,preview:true} : {error:'Shopify operations are disabled in preview.'};
  const token=await getAccessToken();
  if(!token) throw new Error('Your MADSI session expired. Sign in again.');
  const response=await fetch(SHOPIFY_URL+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',...(shopifyIdToken?{'x-shopify-id-token':shopifyIdToken}:{})},...(method==='POST'?{body:JSON.stringify(path==='/connect'&&shopifyIdToken?{shopify_id_token:shopifyIdToken}:{})}:{}),cache:'no-store'});
  const data=await response.json().catch(()=>({}));
  if(!response.ok) throw Object.assign(new Error(data.error||'MADSI could not reach Shopify.'), {
   retryShopifySession: path==='/connect' && response.status===401 && response.headers.get('X-Shopify-Retry-Invalid-Session-Request')==='1',
  });
  return data;
 },[]);
 const load=useCallback(async()=>{
  const status=await request('/status');
  setConnection(status.connection||null);
  const needsReauthorization=status.status==='reauthorization_required';
  setReauthorizationRequired(needsReauthorization);
  if(needsReauthorization) setNotice('Your previous Shopify authorization expired. Reopen MADSi from Shopify Admin and choose Reconnect MAD Warehouse to renew it securely.');
  if(status.connected){
   setReauthorizationRequired(false);
   const [p,o]=await Promise.all([request('/products'),request('/orders')]);
   setProducts(Array.isArray(p.products)?p.products:[]);
   setOrders(Array.isArray(o.orders)?o.orders:[]);
  }
 },[request]);
 const initializeBridge=useCallback(async()=>{
  if(IS_PREVIEW) throw new Error('Live Shopify connection is disabled in this preview.');
  if(!owner) throw new Error('Only a MADSI owner or admin can reconnect the store.');
  const inShopify=isShopifyContext();
  setEmbedded(inShopify);
  if(!inShopify) throw new Error('MADSI is open outside the Shopify app context. Launch it from Shopify Admin → Apps, then retry.');
  setBridgeError('');
  try{
   const app=await loadAppBridge(SHOPIFY_API_KEY,document,window);
   setBridge(app);
   return app;
  }catch(e){
   const message=e instanceof Error?e.message:'Shopify Admin authentication did not load.';
   setBridgeError(message);
   throw e;
  }
 },[owner]); 
 useEffect(()=>{
  if(IS_PREVIEW||!owner)return;
  const inShopify=isShopifyContext();
  setEmbedded(inShopify);
  if(inShopify) void initializeBridge().catch(()=>{});
 },[owner,initializeBridge]);
 useEffect(()=>{
  const status=new URLSearchParams(window.location.search).get('shopify');
  if(status==='connected')setNotice('MAD Warehouse is now connected to MADSI. Store data is available below.');
  else if(status==='setup_required')setError('The secure Shopify app credentials still need to be configured in Supabase. No store access token was created.');
  else if(status)setError('Shopify authorization did not finish ('+status.replaceAll('_',' ')+'). You can retry the connection.');
 },[]);
 useEffect(()=>{if(!loading&&user&&owner)void load().catch(e=>setError(e instanceof Error?e.message:'Could not load Shopify status.'));},[loading,user?.id,owner,load]);
 async function connect(){
  if(IS_PREVIEW){setError('Live Shopify connection is disabled in this preview to protect your production store.');return;}
  setBusy(true);setError('');setNotice('');
  try{
   const app=bridge||await initializeBridge();
   const result=await connectWithShopifySession(app,token=>request('/connect','POST',token));
   if(result.connected===true){
    setReauthorizationRequired(false);
    setNotice('MAD Warehouse is connected. Shopify verified the store and MADSI securely saved an expiring access token.');
    await load().catch(()=>setError('The store is connected, but MADSI could not load all store data. Try Refresh.'));
    return;
   }
   throw new Error(result.error||'MADSI did not confirm the Shopify connection.');
  }catch(e){setError(e instanceof Error?e.message:'Could not connect to Shopify.');}
  finally{setBusy(false);}
 }
 useEffect(()=>{
  if(loading||!user||!owner||!embedded||!bridge||!reauthorizationRequired||busy||autoReconnectStarted)return;
  setAutoReconnectStarted(true);
  void connect();
 },[loading,user?.id,owner,embedded,bridge,reauthorizationRequired,busy,autoReconnectStarted]);
 async function retryShopifySession(){
  setBusy(true);setError('');setBridgeError('');
  try{await initializeBridge();setNotice('Shopify Admin session is ready. Select Reconnect MAD Warehouse to finish.');}
  catch(e){setError(e instanceof Error?e.message:'Could not initialize Shopify Admin.');}
  finally{setBusy(false);}
 }
 if(loading)return <main className="p-8 text-cyan-100">Loading MADSI Business…</main>;
 if(!owner)return <BusinessSalesPage />;
 return <NexusWorkspace><section className="mx-auto max-w-6xl space-y-6 text-cyan-50">
  <header className="rounded-2xl border border-cyan-900/70 bg-gradient-to-br from-slate-950 to-teal-950/40 p-6 sm:p-8"><p className="text-xs font-semibold tracking-[.25em] text-teal-300">MADSI / BUSINESS CONTROL</p><div className="mt-3 flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-3xl font-bold sm:text-4xl">Business center</h1><p className="mt-2 max-w-2xl text-slate-300">Connect MAD Warehouse so MADSI can monitor your catalog, inventory, and orders from one workspace.</p></div><span className="rounded-full border border-cyan-700 px-3 py-1 text-xs">{connection?'SHOPIFY CONNECTED':reauthorizationRequired?'REAUTHORIZATION REQUIRED':'AWAITING CONNECTION'}</span></div></header>
  {IS_PREVIEW&&<p role="status" className="rounded-xl border border-amber-800 bg-amber-950/40 p-4 text-amber-200">Preview mode: live Shopify data and store changes are disabled. The production store is protected.</p>}
  {notice&&<p role="status" className="rounded-xl border border-teal-800 bg-teal-950/40 p-4 text-teal-200">{notice}</p>}
  {error&&<p role="alert" className="rounded-xl border border-rose-900 bg-rose-950/40 p-4 text-rose-200">{error}</p>}
  {!IS_PREVIEW&&(!embedded||bridgeError)&&<div className="rounded-xl border border-cyan-900 p-4 text-sm text-slate-300"><p>{bridgeError||'Shopify Admin session is not active in this page.'}</p><div className="mt-3 flex flex-wrap gap-3"><a href={SHOPIFY_ADMIN_URL} target="_top" rel="noreferrer" className="text-teal-300 underline">Open Shopify Admin Apps</a>{embedded&&<button type="button" onClick={()=>void retryShopifySession()} disabled={busy} className="rounded-lg border border-cyan-700 px-3 py-1.5 text-teal-200 disabled:opacity-60">{busy?'Checking session…':'Retry Shopify session'}</button>}</div></div>}
  <section className="rounded-2xl border border-cyan-900 bg-slate-950 p-5 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs tracking-widest text-slate-400">STORE CONNECTION</p><h2 className="mt-1 text-xl font-semibold">{connection?.shop_name||'MAD Warehouse'}</h2><p className="mt-1 text-sm text-slate-400">{connection?.shop_domain||'uunwqe-eu.myshopify.com'}</p></div><div className="flex flex-wrap gap-2"><button onClick={()=>void load().catch(e=>setError(e.message))} disabled={busy} className="rounded-lg border border-cyan-800 px-4 py-2 text-sm hover:bg-cyan-950">Refresh</button><button onClick={connect} disabled={IS_PREVIEW||busy} className="rounded-lg bg-teal-400 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-60">{busy?'Connecting securely…':connection?'Verify Shopify connection':reauthorizationRequired?'Reconnect MAD Warehouse':'Connect MAD Warehouse'}</button></div></div><p className="mt-4 text-sm text-slate-400">MADSI displays the permissions granted by Shopify below. Supplier ordering stays protected until a supplier account and matching product mapping are configured.</p>{connection&&<p className="mt-3 text-xs text-slate-500">Last verified: {connection.last_verified_at?new Date(connection.last_verified_at).toLocaleString():'Not yet recorded'} · Permissions: {connection.granted_scopes.join(', ')}</p>}</section>
  <CjSourcingPanel endpoint={SHOPIFY_URL} disabled={IS_PREVIEW} />
  {connection&&<ShopifyDraftProductForm endpoint={SHOPIFY_URL} disabled={IS_PREVIEW} />}
  {connection&&<><div className="grid gap-3 sm:grid-cols-3"><div className="rounded-xl border border-cyan-950 bg-slate-950 p-5"><p className="text-sm text-slate-400">Products returned</p><strong className="mt-1 block text-3xl">{products.length}</strong></div><div className="rounded-xl border border-cyan-950 bg-slate-950 p-5"><p className="text-sm text-slate-400">Orders returned</p><strong className="mt-1 block text-3xl">{orders.length}</strong></div><div className="rounded-xl border border-cyan-950 bg-slate-950 p-5"><p className="text-sm text-slate-400">Tracked inventory</p><strong className="mt-1 block text-3xl">{products.reduce((sum,p)=>sum+(p.totalInventory||0),0)}</strong></div></div>
  <section className="rounded-2xl border border-cyan-900 bg-slate-950 p-5"><div className="flex flex-wrap gap-3 border-b border-cyan-950 pb-4"><button onClick={()=>setTab('products')} className={tab==='products'?'rounded-lg bg-teal-400 px-4 py-2 text-sm font-semibold text-slate-950':'rounded-lg border border-cyan-900 px-4 py-2 text-sm'}>Products & inventory</button><button onClick={()=>setTab('orders')} className={tab==='orders'?'rounded-lg bg-teal-400 px-4 py-2 text-sm font-semibold text-slate-950':'rounded-lg border border-cyan-900 px-4 py-2 text-sm'}>Recent orders</button></div>
  {tab==='products'?<div className="mt-4 space-y-3">{products.length===0?<p className="text-sm text-slate-400">No products were returned by Shopify.</p>:products.map(p=><article key={p.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-cyan-950 pb-3"><div><h3 className="font-medium">{p.title}</h3><p className="text-xs text-slate-500">{p.vendor||'No vendor'} · {p.status}</p></div><div className="text-right"><strong>{p.totalInventory} units</strong><p className="text-xs text-slate-500">{p.variants?.nodes?.length||0} variants returned</p></div></article>)}</div>:<div className="mt-4 space-y-3">{orders.length===0?<p className="text-sm text-slate-400">No orders were returned for the current query.</p>:orders.map(o=><article key={o.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-cyan-950 pb-3"><div><h3 className="font-medium">{o.name}</h3><p className="text-xs text-slate-500">{new Date(o.createdAt).toLocaleString()} · {o.displayFinancialStatus} · {o.displayFulfillmentStatus}</p></div><strong>{o.totalPriceSet.shopMoney.amount} {o.totalPriceSet.shopMoney.currencyCode}</strong></article>)}</div>}
  </section></>}
 </section></NexusWorkspace>;
}
