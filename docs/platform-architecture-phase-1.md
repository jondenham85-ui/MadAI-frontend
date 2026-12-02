# MADSI Platform — Phase 1 capability registry

## Purpose

Introduce a shared capability catalog before adding more agents and integrations.
MADSI Core should discover what the platform supports, what is merely registered,
and what is still planned.

## Lifecycle meanings

- **available** — a bounded platform path was verified in the current system.
  This does not certify every downstream provider or user workflow.
- **registered** — a specialist role exists in the backend registry, but its
  end-to-end capability has not been certified by this catalog.
- **planned** — a target tool or connector; no active executor is registered.

## Authorization contract

The authorizeCapability function fails closed for unknown, registered, or
planned capabilities. For available capabilities it checks role, required
scopes, and explicit approval. The returned decision is narrow metadata only;
it does not authorize arbitrary URLs, shell commands, SQL, or broader actions.

Every future executor must:
1. Resolve a stable capability ID from this catalog.
2. Authenticate the caller and derive role/scopes on the server.
3. Call authorizeCapability using server-derived context.
4. Validate inputs against that capability's own schema.
5. Require a separate, auditable approval for consequential writes.
6. Execute through a fixed adapter, never a user-supplied endpoint.
7. Record a sanitized execution receipt and verify the outcome.

## Current scope and limitations

This first slice is a catalog and policy primitive, not a live tool runner.
It does not change Supabase, Cloudflare, Shopify, billing, secrets, DNS,
production routing, or model-provider configuration. Specialist roles remain
marked registered until separately tested. Browser control, code execution,
file mutation, multimodal generation, and Shopify actions remain planned.

The next implementation slice should add typed input schemas and an audited
execution receipt interface, then wire one read-only connector end to end
before enabling any write-capable integration.
