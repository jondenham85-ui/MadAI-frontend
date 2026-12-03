'use client';
import { useCallback, useEffect, useState } from 'react';
import { ApiError, apiRequest } from '@/services/auth';

type ServiceOrder = {
  id: string;
  offerKey: string;
  offerName: string;
  customerEmail: string;
  customerName?: string | null;
  customerPhone?: string | null;
  amountSubtotal: number;
  amountTotal: number;
  currency: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  ownerNotes?: string | null;
  createdAt: string;
};
type OrderResponse = { orders: ServiceOrder[] };
const statuses = ['new', 'in_review', 'in_progress', 'delivered', 'canceled', 'refunded'];
const statusLabel = (value: string) => value.replaceAll('_', ' ');
const money = (amount: number, currency: string) => new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount / 100);

export default function ServiceOrdersPanel() {
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [statusDrafts, setStatusDrafts] = useState<Record<string, string>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      const result = await apiRequest<OrderResponse>('/admin/service-orders');
      const rows = Array.isArray(result.orders) ? result.orders : [];
      setOrders(rows);
      setStatusDrafts(Object.fromEntries(rows.map(order => [order.id, order.fulfillmentStatus])));
      setNoteDrafts(Object.fromEntries(rows.map(order => [order.id, order.ownerNotes || ''])));
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'Service orders could not be loaded.');
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function save(order: ServiceOrder) {
    setSaving(order.id);
    setError('');
    setNotice('');
    try {
      const result = await apiRequest<{ order: ServiceOrder }>(`/admin/service-orders/${order.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          fulfillmentStatus: statusDrafts[order.id] || order.fulfillmentStatus,
          ownerNotes: noteDrafts[order.id] || '',
        }),
      });
      setOrders(previous => previous.map(item => item.id === order.id ? result.order : item));
      setNotice('Order updated. No customer message or external fulfillment was sent.');
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'The order could not be updated.');
    } finally {
      setSaving('');
    }
  }

  return (
    <section id="service-orders" className="mad-card owner-table-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">MADSI / PAID SERVICE WORK</p>
          <h2>Customer orders & fulfillment</h2>
        </div>
        <button type="button" disabled={busy || Boolean(saving)} onClick={() => void load()}>{busy ? 'Refreshing…' : 'Refresh orders'}</button>
      </div>
      <p className="mad-muted">Verified paid checkouts appear here for owner review. Update the work status and internal notes; customer emails, SMS and automatic delivery are not enabled yet.</p>
      {error && <p className="mad-error" role="alert">{error}</p>}
      {notice && <p role="status" className="mad-muted">{notice}</p>}
      {busy ? <p className="empty-state">Loading paid orders…</p> : orders.length === 0 ? (
        <p className="empty-state">No paid service orders yet. The three live checkout links are ready; new orders will appear after Stripe confirms payment.</p>
      ) : (
        <div className="directive-list">
          {orders.map(order => (
            <article key={order.id} className="service-order-card">
              <div className="w-full">
                <div className="panel-heading">
                  <div>
                    <h3>{order.offerName}</h3>
                    <p className="mad-muted">{order.customerName || 'Customer'} · {order.customerEmail}{order.customerPhone ? ` · ${order.customerPhone}` : ''}</p>
                    <p className="mad-muted">{new Date(order.createdAt).toLocaleString()} · {order.paymentStatus}</p>
                  </div>
                  <strong className="metric-value">{money(order.amountTotal, order.currency)}</strong>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_2fr_auto]">
                  <label className="block text-sm">Work status
                    <select className="mt-1 block w-full rounded bg-slate-950 p-3" value={statusDrafts[order.id] || order.fulfillmentStatus} onChange={event => setStatusDrafts(previous => ({ ...previous, [order.id]: event.target.value }))}>
                      {statuses.map(status => <option key={status} value={status}>{statusLabel(status)}</option>)}
                    </select>
                  </label>
                  <label className="block text-sm">Internal notes
                    <textarea className="mt-1 block min-h-12 w-full rounded bg-slate-950 p-3" maxLength={4000} value={noteDrafts[order.id] ?? ''} onChange={event => setNoteDrafts(previous => ({ ...previous, [order.id]: event.target.value }))} placeholder="Record scope, next steps, or delivery notes"/>
                  </label>
                  <div className="flex items-end">
                    <button type="button" disabled={Boolean(saving)} onClick={() => void save(order)}>{saving === order.id ? 'Saving…' : 'Save update'}</button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
