# MADSI platform Phase 2: execution contract

This milestone adds a narrow execution primitive after the Phase 1 capability catalog.

## Included

- A strict input schema for `tool.repository.snapshot`.
- A fixed, GET-only GitHub public repository tree adapter for `jondenham85-ui/MadAI-frontend` on `main`.
- A fail-closed runtime that checks the capability catalog before schema validation and adapter invocation.
- A bounded execution receipt containing capability ID, caller ID when supplied by trusted server context, status, timestamps, result, error code, and provider evidence.
- Regression tests for role/scope denial, schema rejection, fixed endpoint behavior, success receipts, and provider failure handling.

## Security boundary

The runtime accepts a context object, but it does not authenticate a user. A future server route must derive role, user ID, and scopes from a verified MADSI session and trusted server-side profile data. Never forward role or scope values from browser input. The adapter map must be constructed server-side; never accept adapter names, URLs, commands, repository names, branches, or arbitrary fetch options from a user.

The repository adapter always calls one fixed public GitHub endpoint using GET. It does not read private repositories, write files, create commits, open pull requests, or deploy anything.

## Deliberate limitation

This is the first executable connector primitive, not yet a general user-facing tool gateway. It is not wired into the chat or agent request routes and does not persist receipts to Supabase. Those require a separate authenticated server integration and database migration. No production routing, Supabase schema, secrets, Shopify, billing, or DNS were changed.

## Next gate

Before wiring this into agent requests:
1. Derive authorization context from the verified server session and owner profile.
2. Add an owner-only route with strict request/response schemas and rate limits.
3. Persist receipts with row-level access controls and retention limits.
4. Add integration tests proving unauthenticated and non-owner requests cannot invoke the adapter.
5. Re-run the complete regression suite, typecheck, and production build.
