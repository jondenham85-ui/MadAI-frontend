'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Header from '@/components/layout/Header';
import { ApiError, apiRequest } from '@/services/auth';

type IntakeResponse = { success: boolean; message: string };

export default function ServiceIntakePage() {
  const [sessionId, setSessionId] = useState('');
  const [email, setEmail] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [website, setWebsite] = useState('');
  const [goals, setGoals] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setSessionId(params.get('session_id') || '');
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const result = await apiRequest<IntakeResponse>('/service-intake', {
        method: 'POST',
        public: true,
        body: JSON.stringify({ sessionId, email, businessName, website, goals }),
      });
      setSuccess(result.message || 'Your project details were saved.');
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'We could not save your details. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return <><Header /><main className="mad-main" style={{ maxWidth: 760, paddingTop: 42, paddingBottom: 90 }}>
    <section className="mad-card" style={{ padding: 28 }}>
      <p className="eyebrow">MADSI / CUSTOMER PROJECT INTAKE</p>
      <h1 style={{ fontSize: 'clamp(32px,6vw,48px)', lineHeight: 1.08, margin: '12px 0' }}>Let's get your project moving.</h1>
      <p style={{ color: 'var(--muted)', lineHeight: 1.7 }}>Share a few details so the MADSI team can prepare the work included in your paid service. Your payment is verified securely with Stripe before these details are attached to the order.</p>
      {!sessionId && <p className="mad-error" role="alert">This page needs the secure checkout session from your Stripe confirmation link. Open the intake link from your completed checkout.</p>}
      <form onSubmit={submit} className="mt-6 grid gap-4">
        <label className="grid gap-2 text-sm font-semibold">Email used at checkout
          <input type="email" required maxLength={254} autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" />
        </label>
        <label className="grid gap-2 text-sm font-semibold">Business or project name
          <input required maxLength={120} value={businessName} onChange={event => setBusinessName(event.target.value)} placeholder="Your business name" />
        </label>
        <label className="grid gap-2 text-sm font-semibold">Website (optional)
          <input type="url" maxLength={500} value={website} onChange={event => setWebsite(event.target.value)} placeholder="https://yourwebsite.com" />
        </label>
        <label className="grid gap-2 text-sm font-semibold">What would you like MADSI to help you accomplish?
          <textarea required maxLength={2400} rows={6} value={goals} onChange={event => setGoals(event.target.value)} placeholder="Tell us about your goals, current challenge, target customer, or the result you want from this service." />
        </label>
        <p className="text-xs" style={{ color: 'var(--muted)' }}>Do not include passwords, payment-card details, API keys, or other secrets. Only project information is needed.</p>
        {error && <p className="mad-error" role="alert">{error}</p>}
        {success && <p className="text-sm" role="status">{success}</p>}
        <button type="submit" disabled={!sessionId || busy} className="mad-button">{busy ? 'Verifying payment and saving…' : 'Submit project details'}</button>
      </form>
    </section>
  </main></>;
}
