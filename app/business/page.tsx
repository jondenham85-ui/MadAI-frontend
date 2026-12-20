'use client';
import { useCallback, useEffect, useState } from 'react';
import NexusWorkspace from '@/components/layout/NexusWorkspace';
import BusinessSalesPage from '@/components/business/BusinessSalesPage';
import Header from '@/components/layout/Header';
import CjSourcingPanel from '@/components/shopify/CjSourcingPanel';
import ShopifyDraftProductForm from '@/components/shopify/ShopifyDraftProductForm';
import { useUser } from '@/context/UserContext';
import { getFunctionAuthHeaders } from '@/lib/supabase';

const SHOPIFY_URL = 'https://rcetiocftggebqzfuncd.supabase.co/functions/v1/madsi-shopify';
const IS_PREVIEW = process.env.NEXT_PUBLIC_MADSI_PREVIEW_MODE === 'true';
type Connection = { shop_domain: string; shop_name: string | null; granted_scopes: string[]; status: string; last_verified_at: string | null };
type Product = { id: string; title: string; status: string; vendor: string; totalInventory: number; variants?: { nodes: { title: string; price: string; inventoryQuantity: number; inventoryItem?: { tracked: boolean; inventoryLevels?: { nodes: { location: { name: string; isActive: boolean; fulfillsOnlineOrders: boolean }; quantities: { name: string; quantity: number }[] }[] } } }[] } };
type Order = { id: string; name: string; createdAt: string; displayFinancialStatus: string; displayFulfillmentStatus: string; totalPriceSet: { shopMoney: { amount: string; currencyCode: string } } };
type Location = { id: string; name: string; isActive: boolean; fulfillsOnlineOrders: boolean; shipsInventory: boolean };
type FulfillmentOrder = { id: string; status: string; requestStatus: string; assignedLocation?: { location?: { id: string; name: string } }; lineItems?: { nodes: { id: string; totalQuantity: number; remainingQuantity: number; lineItem?: { title: string; sku: string | null } }[] } };
export default function BusinessPage() {
 const { user, loading } = useUser();
 const [connection,setConnection] = useState<Connection|null>(null);
 const [products,setProducts] = useState<Product[]>([]);
 const [orders,setOrders] = useState<Order[]>([]);
 const [locations,setLocations] = useState<Location[]>([]);
 const [fulfillmentOrders,setFulfillmentOrders] = useState<FulfillmentOrder[]>([]);
 const [busy,setBusy] = useState(false);
 const [error,setError] = useState('');
 const [notice,setNotice] = useState('');
 const [reauthorizationRequired,setReauthorizationRequired] = useState(false);
 const [tab,setTab] = useState<'products'|'orders'|'locations'|'fulfillment'>('products');
 const owner = user?.role === 'OWNER' || user?.role === 'ADMIN';

 const request = useCallback(async (path:string, method:'GET'|'POST'='GET', shopifyIdToken?:string) => {
  if(IS_PREVIEW) return path==='/status' ? {connected:false,connection:null,preview:true} : {error:'Shopify operations are disabled in preview.'};
  const authHeaders = await getFunctionAuthHeaders();
  const response=await fetch(SHOPIFY_URL+path,{method,headers:{...authHeaders,...(shopifyIdToken?{'x-shopify-id-token':shopifyIdToken}:{})},...(method==='POST'?{body:JSON.stringify(path==='/oauth/start'?{shop:'uunwqe-eu.myshopify.com'}:{})}:{}),cache:'no-store'});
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
  if(needsReauthorization) setNotice('Your previous Shopify authorization expired. Select Reconnect MAD Warehouse to securely authorize again from MADSI.');
  if(status.connected){
   setReauthorizationRequired(false);
   // Core store data must not be blocked by optional fulfillment access.
   // Shopify may deny fulfillmentOrders unless the store has granted one of
   // the fulfillment read scopes; keep products, orders, and locations usable.
   // Catalog and orders are the essential store data. Locations and
   // fulfillment are optional capabilities and must never block them.
   const [p,o] = await Promise.all([
    request('/products'),
    request('/orders'),
   ]);
   setProducts(Array.isArray(p.products)?p.products:[]);
   setOrders(Array.isArray(o.orders)?o.orders:[]);
   const notices:string[] = [];
   // Location details are not required for catalog or order operations.
   // Skip this endpoint until Shopify grants the optional read_locations scope.
   setLocations([]);
   try {
    const f = await request('/fulfillment-orders');
    setFulfillmentOrders(Array.isArray(f.fulfillmentOrders)?f.fulfillmentOrders:[]);
   } catch (fulfillmentError) {
    setFulfillmentOrders([]);
    const message = fulfillmentError instanceof Error ? fulfillmentError.message : '';
    notices.push(message.includes('fulfillment read permission')
     ? 'Fulfillment details are unavailable because Shopify has not granted fulfillment read access.'
     : 'Fulfillment details could not be loaded right now.');
   }
   setNotice(notices.length ? 'Shopify connected. Products and orders loaded. ' + notices.join(' ') : 'Shopify connected. Products and orders loaded.');
  }
 },[request]);
 useEffect(()=>{
  const status=new URLSearchParams(window.location.search).get('shopify');
  if(status==='connected')setNotice('MAD Warehouse is now connected to MADSI. Store data is available below.');
  else if(status==='setup_required')setError('The secure Shopify app credentials still need to be configured in Supabase.');
  else if(status)setError('Shopify authorization did not finish ('+status.replaceAll('_',' ')+'). You can retry the connection.');
 },[]);
 useEffect(()=>{if(!loading&&user&&owner)void load().catch(e=>setError(e instanceof Error?e.message:'Could not load Shopify status.'));},[loading,user?.id,owner,load]);
 async function connect(){
  if(IS_PREVIEW){setError('Live Shopify connection is disabled in this preview to protect your production store.');return;}
  setBusy(true);setError('');setNotice('');
  try{
   // A stored connection is verified through MADSI's status endpoint. The
   // backend refreshes an expiring Shopify access token automatically.
   // Only launch Shopify authorization when no usable connection exists.
   if(connection && !reauthorizationRequired){
    await load();
    setNotice('MAD Warehouse connection verified. MADSI refreshed the store session when needed.');
    return;
   }
   const authHeaders=await getFunctionAuthHeaders();
   const response=await fetch(SHOPIFY_URL+'/oauth/start',{method:'POST',headers:authHeaders,body:JSON.stringify({shop:'uunwqe-eu.myshopify.com'}),cache:'no-store'});
   const result=await response.json().catch(()=>({}));
   if(!response.ok||typeof result.authorization_url!=='string')throw new Error(result.error||'MADSI could not start secure Shopify authorization.');
   window.location.assign(result.authorization_url);
  }catch(e){setError(e instanceof Error?e.message:'Could not verify the Shopify connection.');}
  finally{setBusy(false);}
 }
 if(loading)return <><Header/><main className="mx-auto max-w-6xl p-8 text-cyan-100">Loading MADSI Business…</main></>;
 if(!owner)return <BusinessSalesPage />;
 return <NexusWorkspace><section className="mx-auto max-w-6xl space-y-6 text-cyan-50">
  <header className="rounded-2xl border border-cyan-900/70 bg-gradient-to-br from-slate-950 to-teal-950/40 p-6 sm:p-8"><p className="text-xs font-semibold tracking-[.25em] text-teal-300">MADSI / BUSINESS CONTROL</p><div className="mt-3 flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-3xl font-bold sm:text-4xl">Business center</h1><p className="mt-2 max-w-2xl text-slate-300">Connect MAD Warehouse so MADSI can monitor your catalog, inventory, and orders from one workspace.</p></div><span className="rounded-full border border-cyan-700 px-3 py-1 text-xs">{connection?'SHOPIFY CONNECTED':reauthorizationRequired?'REAUTHORIZATION REQUIRED':'AWAITING CONNECTION'}</span></div></header>
  {IS_PREVIEW&&<p role="status" className="rounded-xl border border-amber-800 bg-amber-950/40 p-4 text-amber-200">Preview mode: live Shopify data and store changes are disabled. The production store is protected.</p>}
  {notice&&<p role="status" className="rounded-xl border border-teal-800 bg-teal-950/40 p-4 text-teal-200">{notice}</p>}
  {error&&<p role="alert" className="rounded-xl border border-rose-900 bg-rose-950/40 p-4 text-rose-200">{error}</p>}
  <section className="rounded-2xl border border-cyan-900 bg-slate-950 p-5 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs tracking-widest text-slate-400">STORE CONNECTION</p><h2 className="mt-1 text-xl font-semibold">{connection?.shop_name||'MAD Warehouse'}</h2><p className="mt-1 text-sm text-slate-400">{connection?.shop_domain||'uunwqe-eu.myshopify.com'}</p></div><div className="flex flex-wrap gap-2"><button onClick={()=>void load().catch(e=>setError(e.message))} disabled={busy} className="rounded-lg border border-cyan-800 px-4 py-2 text-sm hover:bg-cyan-950">Refresh</button><button onClick={connect} disabled={IS_PREVIEW||busy} className="rounded-lg bg-teal-400 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-60">{busy?'Connecting securely…':connection?'Verify Shopify connection':reauthorizationRequired?'Reconnect MAD Warehouse':'Connect MAD Warehouse'}</button></div></div><p className="mt-4 text-sm text-slate-400">MADSI displays the permissions granted by Shopify below. Supplier ordering stays protected until a supplier account and matching product mapping are configured.</p>{connection&&<p className="mt-3 text-xs text-slate-500">Last verified: {connection.last_verified_at?new Date(connection.last_verified_at).toLocaleString():'Not yet recorded'} · Permissions: {connection.granted_scopes.join(', ')}</p>}</section>
  <CjSourcingPanel endpoint={SHOPIFY_URL} disabled={IS_PREVIEW} />
  {connection&&<ShopifyDraftProductForm endpoint={SHOPIFY_URL} disabled={IS_PREVIEW} />}
  {connection&&<><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><div className="rounded-xl border border-cyan-950 bg-slate-950 p-5"><p className="text-sm text-slate-400">Products returned</p><strong className="mt-1 block text-3xl">{products.length}</strong></div><div className="rounded-xl border border-cyan-950 bg-slate-950 p-5"><p className="text-sm text-slate-400">Orders returned</p><strong className="mt-1 block text-3xl">{orders.length}</strong></div><div className="rounded-xl border border-cyan-950 bg-slate-950 p-5"><p className="text-sm text-slate-400">Tracked inventory</p><strong className="mt-1 block text-3xl">{products.reduce((sum,p)=>sum+(p.totalInventory||0),0)}</strong></div><div className="rounded-xl border border-cyan-950 bg-slate-950 p-5"><p className="text-sm text-slate-400">Locations (optional)</p><strong className="mt-1 block text-lg">Not loaded</strong></div></div>
  <section className="rounded-2xl border border-cyan-900 bg-slate-950 p-5"><div className="flex flex-wrap gap-3 border-b border-cyan-950 pb-4"><button onClick={()=>setTab('products')} className={tab==='products'?'rounded-lg bg-teal-400 px-4 py-2 text-sm font-semibold text-slate-950':'rounded-lg border border-cyan-900 px-4 py-2 text-sm'}>Products & inventory</button><button onClick={()=>setTab('orders')} className={tab==='orders'?'rounded-lg bg-teal-400 px-4 py-2 text-sm font-semibold text-slate-950':'rounded-lg border border-cyan-900 px-4 py-2 text-sm'}>Recent orders</button><button onClick={()=>setTab('locations')} className={tab==='locations'?'rounded-lg bg-teal-400 px-4 py-2 text-sm font-semibold text-slate-950':'rounded-lg border border-cyan-900 px-4 py-2 text-sm'}>Locations</button><button onClick={()=>setTab('fulfillment')} className={tab==='fulfillment'?'rounded-lg bg-teal-400 px-4 py-2 text-sm font-semibold text-slate-950':'rounded-lg border border-cyan-900 px-4 py-2 text-sm'}>Fulfillment</button></div>
  {tab==='products'?<div className="mt-4 space-y-3">{products.length===0?<p className="text-sm text-slate-400">No products were returned by Shopify.</p>:products.map(p=><article key={p.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-cyan-950 pb-3"><div><h3 className="font-medium">{p.title}</h3><p className="text-xs text-slate-500">{p.vendor||'No vendor'} · {p.status} · {p.variants?.nodes?.some(v=>v.inventoryItem?.tracked)?'Inventory tracked':'Inventory not tracked'}</p><div className="mt-2 flex flex-wrap gap-2">{Array.from(new Map((p.variants?.nodes||[]).flatMap(v=>v.inventoryItem?.inventoryLevels?.nodes||[]).map(level=>[level.location.name,level])).values()).map(level=><span key={level.location.name} className="rounded-full border border-cyan-900 px-2 py-1 text-xs text-slate-300">{level.location.name}: {level.quantities.find(q=>q.name==='available')?.quantity??0} available</span>)}</div></div><div className="text-right"><strong>{p.totalInventory} units</strong><p className="text-xs text-slate-500">{p.variants?.nodes?.length||0} variants returned</p></div></article>)}</div>:tab==='orders'?<div className="mt-4 space-y-3">{orders.length===0?<p className="text-sm text-slate-400">No orders were returned for the current query.</p>:orders.map(o=><article key={o.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-cyan-950 pb-3"><div><h3 className="font-medium">{o.name}</h3><p className="text-xs text-slate-500">{new Date(o.createdAt).toLocaleString()} · {o.displayFinancialStatus} · {o.displayFulfillmentStatus}</p></div><strong>{o.totalPriceSet.shopMoney.amount} {o.totalPriceSet.shopMoney.currencyCode}</strong></article>)}</div>:tab==='locations'?<div className="mt-4 space-y-3">{locations.length===0?<p className="text-sm text-slate-400">Location details are not loaded in this view. This optional data does not affect product, inventory, or order access.</p>:locations.map(l=><article key={l.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-cyan-950 pb-3"><div><h3 className="font-medium">{l.name}</h3><p className="text-xs text-slate-500">{l.isActive?'Active':'Inactive'} · {l.shipsInventory?'Stores inventory':'No inventory'}</p></div><strong className="text-sm">{l.fulfillsOnlineOrders?'Fulfills online orders':'Does not fulfill online orders'}</strong></article>)}</div>:<div className="mt-4 space-y-3">{fulfillmentOrders.length===0?<p className="text-sm text-slate-400">No open fulfillment orders are available here, or Shopify has not granted optional fulfillment read access. Products and orders remain available.</p>:fulfillmentOrders.map(f=><article key={f.id} className="rounded-lg border-b border-cyan-950 pb-3"><div className="flex flex-wrap items-center justify-between gap-2"><strong>{f.status.replaceAll('_',' ')} · {f.requestStatus.replaceAll('_',' ')}</strong><span className="text-xs text-slate-400">{f.assignedLocation?.location?.name||'Location not assigned'}</span></div><div className="mt-2 space-y-1 text-sm text-slate-300">{(f.lineItems?.nodes||[]).map(item=><p key={item.id}>{item.lineItem?.title||'Order item'} {item.lineItem?.sku?'· '+item.lineItem.sku:''} · {item.remainingQuantity} remaining of {item.totalQuantity}</p>)}</div></article>)}</div>}
  </section></>}
 </section></NexusWorkspace>;
}
