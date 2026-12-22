# MADSI Tool Sandbox — Security and Integration Plan

## Current safety boundary

The Tool Registry is a proposal and review system only. It stores source artifacts and JSON contracts. The owner-only static review endpoint computes a SHA-256 digest and screens for selected dynamic-code, network, process, filesystem, and credential-related patterns. It does not execute source code. Static findings are heuristics, not proof of safety; a clean result is not a security certification. The production MADSI Agents Edge Function must never evaluate, import, dynamically load, or execute registry artifact text. A registry status of `approved` means approved for technical integration review only; it is not permission to execute, publish, or expose a tool to customers.

## Required architecture before execution is enabled

1. **Separate execution trust boundary**
   - Run tools in a dedicated isolated runtime, separate from the MADSI Agents API and its service-role credentials.
   - The runner receives no Supabase service-role key, auth signing secret, Stripe key, GitHub token, or general application environment.
   - Each invocation runs in a fresh, short-lived isolate/container with a hard deadline, CPU and memory ceilings, bounded input/output, and automatic termination.
   - No filesystem persistence, process spawning, shell access, package installation, or unrestricted dynamic imports.

2. **Deny-by-default network and capabilities**
   - Outbound network is disabled by default. A tool cannot make arbitrary HTTP requests.
   - Any future connector access must be an explicit, named capability with a narrow allowlist, scoped credentials held outside the runner, user/owner authorization, and per-call audit records.
   - No capability may be inferred from tool code, prompt text, tool metadata, or a prior approval status.

3. **Immutable tool versions**
   - Store each reviewed artifact as an immutable version with a SHA-256 digest.
   - Review and test reports must identify the exact digest, runtime version, dependency lock, and contract version.
   - Any source, dependency, permission, or schema change creates a new version and invalidates the prior review.
   - Do not execute mutable branch URLs or fetch code at invocation time.

4. **Validation pipeline**
   - Parse source as data; never evaluate it in the registry API.
   - Enforce source, schema, metadata, input, output, and execution-time limits.
   - Reject unsupported language features and dependencies before staging.
   - Run static checks, dependency and secret scanning, contract tests, adversarial input tests, and sandbox escape tests.
   - Treat all tool inputs and outputs as untrusted. Validate input and output against the approved JSON schemas.

5. **Promotion and approvals**
   - Lifecycle: `draft → review → staged → approved_for_release → enabled`, with `disabled` available as an immediate kill switch.
   - Approval for review, approval for release, and enabling for customers are separate actions.
   - Require a recorded owner approval for release, plus a successful test report for the exact artifact digest.
   - Start with owner-only staging. Customer access must be explicitly scoped by plan, tenant, and tool capability.

6. **Observability and rollback**
   - Record actor, tenant, tool ID/version/digest, invocation ID, timestamp, duration, resource usage, outcome, and granted capabilities. Never log secrets or raw sensitive payloads.
   - Apply per-user and per-tool rate limits, concurrency limits, and spend ceilings.
   - Provide a global kill switch and per-tool disable action.
   - Roll back by disabling the affected version and routing to a previously reviewed immutable version; never silently substitute unreviewed code.

## Release gates

Execution must remain disabled until all of the following are demonstrated in a non-production environment:

- Isolation tests prove a tool cannot read host secrets, other tenants' data, or another invocation's memory.
- Network-denial tests prove arbitrary outbound access is blocked.
- CPU, memory, time, input, and output limits are enforced under hostile workloads.
- Authentication, tenant isolation, capability checks, schema validation, audit logging, rate limits, and kill switch tests pass.
- Security review and owner approval cover the exact artifact digest and runtime configuration.
- A rollback drill succeeds.

## Implementation order

1. Keep the existing registry proposal-only and close any source-artifact exposure to non-owners.
2. Add immutable version/digest and audit-event storage.
3. Build a separate staging runner with no production secrets or default network access.
4. Add contract validation and adversarial tests.
5. Add owner-only staging and explicit release approval.
6. Run the release gates, then enable a narrowly scoped first-party tool.

**Current status:** Registry proposal handling and owner-only static artifact screening are implemented in the draft branch. The static scanner is a lightweight heuristic only. There is still no isolated execution runtime, no contract test runner, and no customer-facing tool execution. No registry artifact is executable. Do not enable execution in the production Edge Function as a shortcut.

## Immutable version and audit storage checkpoint

Migrations add `madsi_tool_versions` and `madsi_tool_events` as append-only tables. Version rows retain the exact source, schemas, SHA-256 digest, review report, actor, and creation time. Audit events record lifecycle milestones without storing raw secrets or execution payloads. Both tables have RLS enabled, direct anon/authenticated access revoked, and database triggers that reject updates and deletes.

The owner-only API now calls service-role-only PostgreSQL RPCs for proposal creation and lifecycle transitions. Proposal creation atomically writes the registry row, immutable source snapshot, and `proposal_created` event. Static review, approval, and disable operations lock the registry row, enforce digest/review prerequisites, update the mutable registry status, and append an audit event referencing the immutable version in the same transaction. Approval requires a completed static review and is blocked when the report contains high-severity findings or marks manual review as required. The disposable PostgreSQL workflow exercises successful lifecycle writes, digest mismatch rejection, high-severity approval blocking, approval gating, audit counts, direct-access revocation, and append-only triggers.

These migrations have not been applied to production. The API still does not stage or execute artifacts; the runner is not deployed or connected.

## Cloudflare runner implementation checkpoint

A separate scaffold now exists at `madsi-tool-runner/`. It uses Cloudflare Dynamic Workers through a Worker Loader binding rather than Workers for Platforms dispatch namespaces. The connected Cloudflare account currently returns an access/provisioning error when dispatch namespaces are queried, so the design does not depend on that product being enabled.

The separate runner scaffold:
- loads one fresh Dynamic Worker per request;
- passes no host environment bindings to generated code;
- sets `globalOutbound: null` to deny outbound network access;
- sets a 50 ms CPU limit and a five-second host response deadline;
- bounds request, input, and output sizes;
- requires a server-side `MADSI_RUNNER_TOKEN` secret;
- requires the caller to supply the SHA-256 digest recorded by static review and rejects any artifact whose digest does not match;
- is not yet deployed or connected to the registry.

The existing `mad-ai-frontend` and `madsi-inference` Workers were inspected. Neither currently has a Worker Loader binding. The inference Worker contains live service bindings and provider configuration, so it must not be repurposed as the generated-code execution environment.

**Remaining before any tool can run:** deploy the separate runner to a non-production Worker, configure its secret, add owner/session verification in the server-side registry caller, validate JSON schemas, add rate/concurrency limits and immutable version/audit records, and pass the adversarial sandbox test suite. The current scaffold is not connected to production and is not customer-facing.
