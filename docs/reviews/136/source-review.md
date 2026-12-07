# Ticket #136 — Independent Codex source review

Reviewer: Codex, **not Claude**
Base: `29d1bfd1138ba4a1e424895f78fba075f4f9a1a6`
Implementation: `89cd6c88b503107a1b276a42d65806af91010342`

**Outcome: No confirmed actionable defects found in the supplied source.** This is a source-only assessment, not Claude approval.

The supplied implementation consistently handles the main requirements:

- Polling checks visibility when scheduling and immediately before executing requests. Terminal cached results stop automatic polling.
- The browser client restricts requests to the same origin, preserves browser-managed CSRF protections described by ADR019r3, and redirects 401 responses to sign-in with a constrained local return path.
- The polling adapter forwards cancellation and checks it before updating its ETag cache. A 304 preserves the cached object; failed responses invalidate the adapter cache.
- Error rendering uses React text escaping, safe own-property message lookup, and a null-prototype field-error map. HTTP 403 renders the Forbidden state, while 404 uses neutral access wording.
- Query clients are allocated per provider instance, avoiding a module-global server cache.

## Additional verification recommended

These are coverage suggestions, **not confirmed defects**:

1. Exercise `usePolling` through a mounted React component and actual `visibilitychange` events. The supplied observer test verifies the options logic but manually updates options, so it does not independently establish the hook’s subscription and rerender behavior.
2. Abort a deferred `createPolledQuery` request after its response becomes available and confirm it cannot replace the existing ETag cache.
3. Verify that an initial 304 without cached data produces the intended error behavior. The current implementation rejects it, which is reasonable, but that edge case is not covered by the supplied tests.

## Verification limits and outstanding gates

I inspected the supplied final source and condensed test logic. I did not access the repository, read the review skill or handoff, independently inspect the complete pinned diff, or execute checks.

The primary agent reports successful lint, typecheck, build, and 10 new tests, with 76/77 full-suite tests passing and one known Windows token-path failure. Those execution results are **not independently verified by this reviewer**.

The documented lead confirmations for the query-library choice and CSRF wording remain open. Mandatory Claude review and any required human approval remain pending; this report does not replace them.
