# MADSI Autonomous Revenue Worker — Implementation Contract

## Status

Design contract only. This change does not enable autonomous execution, change production schedules, alter billing, or deploy a worker. The production scheduler currently runs every minute, claims due scheduled workflows, and creates `approval_required` runs for the three enabled revenue/funnel workflows. The current runner has no safe unattended inference path: `madsi-agents` calls `madsi-api/api/tasks` using a user Bearer token, and the API enforces user authentication and usage controls. Do not bypass those controls by using the Supabase service-role key as a user credential.

## Goal

Allow MADSI to perform low-risk, internal revenue work while the owner is away, with persistent progress and verified outcomes. A worker must be durable, idempotent, observable, bounded, and fail closed.

## Allowed autonomous work

- Research and summarize publicly available market and product opportunities.
- Analyze MADSI-owned, authorized business metrics and funnel performance.
- Draft offers, landing-page copy, product descriptions, content, outreach, and follow-up sequences.
- Create internal tasks, checklists, and recommendations.
- Record run summaries, evidence references, costs that are actually known, and next steps.

## Always approval-gated

- Publishing or materially changing public pages, listings, pricing, or offers.
- Sending email, SMS, social posts, DMs, or other customer-facing communications.
- Purchases, paid supplier orders, subscriptions, advertising spend, refunds, payouts, and financial transfers.
- Changing account ownership, roles, credentials, payment settings, integrations, or production infrastructure.
- Any external action not explicitly listed in the autonomous allowlist.

A model-produced proposal is never proof that an external action occurred. Record actual sales only from verified payment/order evidence.

## Required architecture

1. **Authenticated scheduler tick:** retain the existing secret-authenticated scheduler route. Do not expose the service-role credential or scheduler secret to clients.
2. **Atomic claim:** use a database RPC with row locking and an idempotency key. A worker must never execute the same scheduled occurrence twice.
3. **Explicit autonomy policy:** add a server-controlled mode/allowlist per workflow. Existing workflows remain approval-required by default. Do not silently convert existing records.
4. **Inference authorization:** add a dedicated internal inference path that preserves per-user identity, plan/usage limits, rate limits, and audit attribution. It must use a narrowly scoped internal credential, never pretend a service-role key is a user JWT, and never bypass the established billing/usage reservation flow.
5. **Bounded execution:** enforce concurrency, maximum run duration, prompt/output limits, and per-account daily budgets. Claim leases must expire and stale runs must be recoverable without overwriting a live lease.
6. **Persisted result:** save status transitions, Farmer identity, start/end timestamps, retry count, sanitized errors, evidence, generated artifacts, and approval-required proposed actions.
7. **Owner controls:** show autonomous vs approval-required status clearly; allow pause/resume; show last success, next run, failures, usage/cost, and verified revenue.
8. **No false revenue:** revenue and profit must be sourced from verified Stripe/Shopify records, net of known fees, refunds, supplier costs, and tax treatment. Unknown costs stay unknown rather than being guessed.

## Execution state machine

`draft -> enabled -> due -> claimed -> running -> completed | failed | approval_required`

- Only a workflow with an explicit server-side autonomous policy may transition from `due` to `claimed` without owner approval.
- Any proposed external action transitions to `approval_required`; internal analysis can still be saved.
- Retries use the same idempotency key for a scheduled occurrence and a bounded retry policy.
- Failed inference, unavailable integrations, exhausted budgets, or missing authorization must stop safely and create a visible diagnostic.

## Required tests before activation

- Unauthorized scheduler requests are rejected.
- Client requests cannot set or elevate autonomous mode.
- Existing schedules remain approval-required after migration.
- Atomic claim prevents duplicate runs under concurrent ticks.
- User identity, plan limits, usage reservations, and rate limits remain enforced.
- A queued run executes only when its workflow policy explicitly permits it.
- External actions are proposed, never performed by the reasoning-only worker.
- Timeout, provider failure, malformed output, and stale lease recovery are deterministic.
- Run history is persisted and status transitions are auditable.
- Revenue totals reconcile to verified payment/order records; draft forecasts are not counted as earned revenue.

## Activation sequence

1. Implement the dedicated internal inference authorization and usage-reservation path.
2. Add schema migration and explicit per-workflow autonomy controls (default off).
3. Implement atomic claim/lease processing and bounded worker execution.
4. Add owner dashboard visibility and pause controls.
5. Run unit, integration, concurrency, and staging tests.
6. Enable one internal-only Revenue Farmer workflow with no external actions.
7. Verify saved results and usage accounting before expanding the allowlist.
8. Keep all publishing, messaging, purchasing, and spend behind explicit owner approval.

## Current production evidence checked during planning

- Supabase cron job `madsi-agents/internal/scheduler-tick` is active on a one-minute schedule.
- The latest inspected cron executions succeeded.
- Three enabled scheduled workflows exist: daily revenue intelligence, daily funnel review, and weekly revenue execution plan.
- Their `approval_required` flags are true.
- 58 scheduled runs and 3 manual runs were found awaiting approval at inspection time.
- The existing `madsi_claim_due_automation` RPC correctly checks schedule due time and uses an idempotency key, but creates approval-required runs for these workflows.
- `executeAutomationRun` currently invokes the authenticated MADSI task API using a user Bearer token. The internal scheduler does not possess such a token. A service-role shortcut would bypass the current user-authentication/usage contract and is explicitly prohibited.

These counts are point-in-time observations, not permanent guarantees.


## Implementation progress

The first code increment adds `supabase/functions/madsi-agents/autonomy-policy.mjs` and focused Node tests. The policy helpers:
- default autonomy to off;
- accept only server-supplied allowlisted internal operations;
- reject external actions such as publishing, messaging, purchases, ads spend, refunds, payouts, ownership changes, and infrastructure changes;
- bound run count, prompt/output sizes, and duration;
- route any proposed external action to owner approval.

This is a tested policy primitive, not yet wired into the scheduler or inference path. Existing workflows remain approval-required. No production database, Edge Function, billing configuration, schedule, or deployment was changed by this increment.

## Internal authentication implementation

A shared internal-auth module now provides SHA-256 scheduler-secret verification, constant-time digest comparison, and strict validation of internal inference requests. The existing MADSI Agents scheduler endpoint uses this shared verifier rather than maintaining a separate inline implementation.

The next integration step is to use the same scheduler credential across the Agents Edge Function, the MADSI API internal execution endpoint, and the Cloudflare inference Worker. The inference Worker currently accepts user JWTs only; it has no scheduler-secret binding. Until the trusted internal path is implemented and tested end to end, scheduled AI execution must remain approval-gated and no production deployment should be activated.
