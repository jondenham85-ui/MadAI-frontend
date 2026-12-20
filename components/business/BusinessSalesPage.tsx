'use client';

import { useUser } from '@/context/UserContext';
import Header from '@/components/layout/Header';

const plans = [
  {
    id: 'business_team',
    name: 'Business Team',
    price: '$99',
    interval: 'month',
    description: 'For a business owner or individual operator who needs more daily work capacity.',
    tasks: '500 tasks per user, per day',
    features: ['Unlimited daily chat', 'Recurring AI workflows', 'Business and research assistance', 'Code, website and creative generation', 'Secure Stripe subscription checkout'],
    featured: true,
  },
  {
    id: 'business_scale',
    name: 'Business Scale',
    price: '$299',
    interval: 'month',
    description: 'For individual operators with high-volume daily workloads.',
    tasks: '2,000 tasks per user, per day',
    features: ['Everything in Business Team', 'Higher task capacity for each user', 'Recurring AI workflows', 'Support for heavier individual workloads'],
    featured: false,
  },
];

export default function BusinessSalesPage() {
  const { user, loading } = useUser();
  const checkoutHref = (plan: string) => loading ? '/pricing' : user ? `/pricing?checkout=${plan}&interval=month` : `/signup?plan=${plan}&interval=month`;
  const checkoutLabel = loading ? 'View plan options' : user ? 'Continue to checkout' : 'Create account and continue';
  return (
    <>
    <Header />
    <main className="min-h-screen bg-[#031b1e] px-4 py-12 text-cyan-50 sm:px-6 lg:py-20">
      <div className="mx-auto max-w-6xl">
        <header className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-semibold tracking-[.28em] text-teal-300">MADSI / BUSINESS</p>
          <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-6xl">Put your business work in motion.</h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-slate-300 sm:text-lg">
            Use one workspace for research, planning, writing, coding, website creation and repeatable workflows. MADSI coordinates specialist Farmers while you review the work and stay in control.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href={checkoutHref("business_team")} className="rounded-xl bg-teal-300 px-6 py-3 font-semibold text-slate-950 transition hover:bg-teal-200">{loading ? "Loading…" : user ? "Continue with Business Team · $99/mo" : "Start Business Team · $99/mo"}</a>
            <a href="/pricing" className="rounded-xl border border-cyan-800 px-6 py-3 font-semibold text-cyan-100 transition hover:bg-cyan-950">Compare all plans</a>
          </div>
          <p className="mt-3 text-xs text-slate-400">Secure checkout through Stripe. Applicable sales tax is calculated at checkout where MADSI is registered to collect it.</p>
        </header>

        <section className="mt-14 grid gap-5 lg:grid-cols-2" aria-label="Business plans">
          {plans.map((plan) => (
            <article key={plan.id} className={plan.featured ? 'rounded-3xl border border-teal-400/70 bg-gradient-to-b from-teal-950/70 to-slate-950 p-7 shadow-2xl shadow-teal-950/30' : 'rounded-3xl border border-cyan-900 bg-slate-950 p-7'}>
              <p className="text-sm font-semibold text-teal-300">{plan.featured ? 'RECOMMENDED STARTING POINT' : 'FOR HIGHER VOLUME'}</p>
              <h2 className="mt-3 text-2xl font-bold">{plan.name}</h2>
              <p className="mt-2 min-h-12 text-sm leading-6 text-slate-300">{plan.description}</p>
              <p className="mt-6 text-5xl font-bold tracking-tight">{plan.price}<span className="ml-1 text-base font-normal text-slate-400">/{plan.interval}</span></p>
              <p className="mt-2 text-sm font-medium text-teal-200">{plan.tasks}</p>
              <ul className="mt-6 space-y-3 text-sm text-slate-200">
                {plan.features.map((feature) => <li key={feature} className="flex gap-3"><span className="text-teal-300" aria-hidden="true">✓</span><span>{feature}</span></li>)}
              </ul>
              <a href={checkoutHref(plan.id)} className={plan.featured ? 'mt-8 block rounded-xl bg-teal-300 px-5 py-3 text-center font-semibold text-slate-950 hover:bg-teal-200' : 'mt-8 block rounded-xl border border-cyan-700 px-5 py-3 text-center font-semibold text-cyan-50 hover:bg-cyan-950'}>{checkoutLabel} · {plan.name}</a>
            </article>
          ))}
        </section>

        <section className="mt-12 grid gap-4 rounded-3xl border border-cyan-900/80 bg-slate-950/80 p-7 sm:grid-cols-3">
          <div><h3 className="font-semibold text-teal-200">One workspace</h3><p className="mt-2 text-sm leading-6 text-slate-400">Move between conversations, tasks and creative work without juggling separate AI tools.</p></div>
          <div><h3 className="font-semibold text-teal-200">Specialist agents</h3><p className="mt-2 text-sm leading-6 text-slate-400">Use research, business, revenue, funnel, code and other specialist agents for focused work.</p></div>
          <div><h3 className="font-semibold text-teal-200">You stay in control</h3><p className="mt-2 text-sm leading-6 text-slate-400">Review outputs and approve consequential actions. MADSI does not promise revenue or automatically publish work.</p></div>
        </section>
        <p className="mx-auto mt-8 max-w-3xl text-center text-xs leading-5 text-slate-500">
          Business Team and Business Scale limits apply per user. Despite the plan names, shared team workspaces and seat management are not included in this release; each account uses its own workspace. Recurring workflows wait for approval before scheduled execution. Generated websites and code are deliverables to review, not automatic publication. MADSI does not guarantee revenue or business results. Subscriptions renew until cancelled; applicable tax is shown before payment.
        </p>
      </div>
    </main>
    </>
  );
}
