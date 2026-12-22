# MADSI isolated tool runner

This is a separate Cloudflare Worker project for owner-approved MADSI tool experiments. It is deliberately not part of the public frontend Worker, the Supabase Agents Edge Function, or the existing inference Worker.

## Security boundary

- Each request creates a fresh Cloudflare Dynamic Worker with `LOADER.load()`.
- The Dynamic Worker receives no `env` bindings and therefore no MADSI, Supabase, Stripe, GitHub, or provider credentials.
- `globalOutbound: null` blocks outbound `fetch()` and `connect()` calls.
- CPU is capped at 50 ms; the host enforces a five-second wall-clock timeout.
- Request, source, input, and output sizes are bounded.
- The runner requires a separately configured `MADSI_RUNNER_TOKEN` secret.
- Every execution request must include the exact SHA-256 digest recorded during owner static review; the runner recomputes it and rejects mismatches.
- Tool source is treated as an async function body and must return a JSON-serializable value. It receives one read-only-by-convention `input` value. Do not assume JavaScript objects are intrinsically immutable; the input is isolated to this invocation.
- The endpoint is not wired to the MADSI UI or production tool registry. It is not customer-facing.

## Local checks

Use the Cloudflare CLI already selected by the repository's Cloudflare configuration:

```sh
cd madsi-tool-runner
npm install
npm run dev

# Build and validate the Worker locally; this does not deploy it.
npm run build
```

Before any deployment, add the runner token as a Cloudflare Worker secret using the approved Cloudflare account and validate the Worker Loader binding is provisioned. Never commit the token.

## Required integration gates

1. Deploy only to a non-production Worker name/environment first.
2. Set a high-entropy runner token as a Worker secret and configure the matching secret only in the owner-authenticated MADSI server-side caller.
3. Add a server-side adapter that verifies the owner's session and tool status before calling this endpoint. Never expose the runner token to a browser.
4. Add JSON Schema validation for inputs and outputs, immutable artifact-version checks, per-owner rate limits, concurrency caps, and audit events before allowing tool execution.
5. Test network denial, CPU exhaustion, wall-clock timeout, output limits, malformed input, unauthorized access, and cross-request isolation.
6. Keep customer execution disabled until a separate release approval and security review pass.

The runner is a scaffold, not a production-ready customer tool platform. Do not deploy or connect it to live MADSI until these gates are complete.
