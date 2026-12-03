'use client';

import { useState, type FormEvent } from 'react';
import { getAccessToken } from '@/lib/supabase';

type CreatedProduct = { id: string; title: string; status: string };

export default function ShopifyDraftProductForm({ endpoint, disabled }: { endpoint: string; disabled: boolean }) {
  const [title, setTitle] = useState('');
  const [vendor, setVendor] = useState('MADSI');
  const [productType, setProductType] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<CreatedProduct | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || busy) return;
    setBusy(true); setError(''); setCreated(null);
    try {
      const token = await getAccessToken();
      if (!token) throw new Error('Your MADSI session expired. Sign in again.');
      const response = await fetch(`${endpoint}/products`, {
        method: 'POST', cache: 'no-store',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, vendor, productType, descriptionHtml: description }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'MADSI could not create the Shopify draft.');
      if (data.published !== false || data.product?.status !== 'DRAFT') {
        throw new Error('Shopify did not confirm an unpublished draft. Check the Shopify catalog before retrying.');
      }
      setCreated(data.product);
      setTitle(''); setProductType(''); setDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Draft creation failed.');
    } finally { setBusy(false); }
  }

  return <section className="space-y-4 rounded-2xl border border-cyan-900 bg-slate-950 p-5">
    <div>
      <h2 className="text-xl font-semibold">Create a Shopify product draft</h2>
      <p className="mt-1 text-sm text-slate-300">Prepare a product in MADSI and save it to Shopify as an unpublished draft. Nothing goes live until you publish it in Shopify.</p>
    </div>
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm sm:col-span-2">Product title
        <input required maxLength={255} value={title} onChange={e => setTitle(e.target.value)} disabled={disabled || busy} className="mt-1 block w-full rounded-lg border border-cyan-800 bg-slate-900 p-2" />
      </label>
      <label className="text-sm">Vendor
        <input maxLength={255} value={vendor} onChange={e => setVendor(e.target.value)} disabled={disabled || busy} className="mt-1 block w-full rounded-lg border border-cyan-800 bg-slate-900 p-2" />
      </label>
      <label className="text-sm">Product type
        <input maxLength={255} value={productType} onChange={e => setProductType(e.target.value)} disabled={disabled || busy} className="mt-1 block w-full rounded-lg border border-cyan-800 bg-slate-900 p-2" />
      </label>
      <label className="text-sm sm:col-span-2">Description
        <textarea rows={4} maxLength={10000} value={description} onChange={e => setDescription(e.target.value)} disabled={disabled || busy} className="mt-1 block w-full rounded-lg border border-cyan-800 bg-slate-900 p-2" />
      </label>
      <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={disabled || busy || !title.trim()} className="rounded-lg bg-teal-400 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-60">{busy ? 'Saving unpublished draft…' : 'Create unpublished draft'}</button>
        <span className="text-xs text-slate-400">This action creates a Shopify draft only; it does not publish, order, or charge anything.</span>
      </div>
    </form>
    {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
    {created && <p role="status" className="rounded-lg border border-teal-800 bg-teal-950/40 p-3 text-sm text-teal-200">Draft created: {created.title} · {created.status}. You can review it in Shopify before publishing.</p>}
  </section>;
}
