'use client';

import { useState, type FormEvent } from 'react';
import { getAccessToken } from '@/lib/supabase';

const CJ_APP = 'https://uunwqe-eu.myshopify.com/admin/api_permissions/786046943280/redirect';
const usd = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
type Candidate = { id: string; title: string; variant: string; sku: string; stock: number; cost: number; price: number; shipping: number; transit: number; method: string };
type Result = { candidates: Candidate[]; inspected: number; seasonClosed: boolean; checkedAt?: string };

export default function CjSourcingPanel({ endpoint, disabled }: { endpoint: string; disabled: boolean }) {
  const [zip, setZip] = useState('');
  const [mode, setMode] = useState<'holiday' | 'trending'>('holiday');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState<{ zip: string; data: Result } | null>(null);

  async function scan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || busy) return;
    setBusy(true); setError(''); setReport(null);
    try {
      const token = await getAccessToken();
      if (!token) throw new Error('Sign in to MADSI again.');
      const res = await fetch(`${endpoint}/supplier-scan`, {
        method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(65_000),
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, zip }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'The CJ catalog scan failed.');
      setReport({ zip, data });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The CJ catalog scan failed.');
    } finally { setBusy(false); }
  }

  return <section className="space-y-4 rounded-2xl border border-cyan-900 bg-slate-950 p-5">
    <div><h2 className="text-xl font-semibold">Dropshipping product finder</h2>
    <p className="mt-1 text-sm text-slate-300">Check CJdropshipping for Christmas products or supplier-flagged trends. A match is a sourcing lead, not a sales forecast.</p></div>
    <p className="text-sm text-slate-300">Authorize MAD Warehouse in <a className="text-teal-300 underline" href={CJ_APP} target="_blank" rel="noreferrer">the CJdropshipping Shopify app</a>. Use CJ to list or connect the matching SKU before publishing, so CJ can fulfill it.</p>
    <form onSubmit={scan} className="flex flex-wrap items-end gap-3">
      <label className="text-sm">Mode<select className="mt-1 block rounded-lg border border-cyan-800 bg-slate-900 p-2" disabled={busy || disabled} value={mode} onChange={e => setMode(e.target.value === 'trending' ? 'trending' : 'holiday')}><option value="holiday">Christmas</option><option value="trending">Trending on CJ</option></select></label>
      <label className="text-sm">Sample U.S. delivery ZIP<input className="mt-1 block w-40 rounded-lg border border-cyan-800 bg-slate-900 p-2" required pattern="[0-9]{5}" inputMode="numeric" maxLength={5} value={zip} onChange={e => setZip(e.target.value)} disabled={busy || disabled} autoComplete="off" /></label>
      <button type="submit" disabled={busy || disabled} className="rounded-lg bg-teal-400 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-60">{busy ? 'Checking CJ…' : 'Scan supplier catalog'}</button>
    </form>
    <p className="text-xs text-slate-400">One scan can use up to 110 CJ API points. No scans run in the background and MADSI never imports, publishes or purchases from this panel.</p>
    {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
    {report && <div role="status" className="space-y-2 text-sm">
      <p>{report.data.seasonClosed ? 'Christmas sourcing is closed for this season.' : `${report.data.candidates.length} matches from ${report.data.inspected} inspected products. Quotes are estimates for ZIP ${report.zip} only.`}{report.data.checkedAt && ` CJ checked ${new Date(report.data.checkedAt).toLocaleString()}.`}</p>
      {report.data.candidates.map(item => <article key={item.id} className="rounded-lg border border-cyan-900 p-3">
        <h3 className="font-semibold">{item.title}</h3>
        <p className="mt-1 text-slate-300">CJ SKU: <code className="break-all">{item.sku}</code>{item.variant && ` · ${item.variant}`} · verified U.S. stock: {item.stock}</p>
        <p className="mt-1 text-slate-300">Product {usd(item.cost)} + estimated freight {usd(item.shipping)} via {item.method}. Estimated transit up to {item.transit} days before handling.</p>
        <p className="mt-1 text-slate-300">Suggested price: {usd(item.price)} (excludes fees, ads, returns and taxes). Recheck the SKU, dispatch estimate and fulfillment connection in CJ before listing.</p>
      </article>)}
    </div>}
  </section>;
}
