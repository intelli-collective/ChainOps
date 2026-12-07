# Browser API and live queries

Import `api` from `lib/api/client.ts`; feature code calls the generated typed client through this instance. It enforces same-origin requests and redirects 401s to `/sign-in?returnTo=...`. ADR-019 uses browser-managed Fetch Metadata / Origin headers; do not manually set these or add CSRF tokens. Requests reject redirects so credentials and business writes cannot follow an unexpected destination.

The root layout supplies `QueryProvider`. Queries and mutations do not retry automatically. No query cache is persisted or shared across server requests. Sign-out should navigate to the signed-out page with a full document navigation to discard the mounted user's cache.

For polling, create one stable `createPolledQuery` callback per resource and complete query key, then pass it to `usePolling`. Include the organization/project, resource identifier, filters and signed-in account in the key where applicable. Do not reuse the callback for another key or account.

```tsx
const queryFn = createPolledQuery((headers, signal) =>
  api.GET("/api/v1/projects/{projectId}/runs/{runNumber}", {
    params: { path: { projectId, runNumber } },
    headers,
    signal,
  }),
);
// Keep queryFn stable with useMemo for the resource's identifiers.
// isTerminal comes from the feature's approved state rules.
const run = usePolling({
  queryKey: ["run", projectId, runNumber],
  queryFn,
  interval: pollingIntervals.run,
  isTerminal,
});
```

`pollingIntervals` provides run (3 s), list (15 s) and notification (30 s) defaults. Hidden tabs do not initiate requests. A request already in flight may finish; terminal data disables subsequent polls, including after visibility changes. After a failed poll, 401/403/404 stop polling until the screen is opened again, and 429/503 wait at least `Retry-After`; other failures keep the interval. Normal component unmount cancellation uses TanStack Query's signal, which must be forwarded to the typed client.

`ErrorDisplay` renders a forbidden state for 403 and a neutral “not found or no access” state for 404. Pass owning modules' message tables to `toErrorDisplay` / `ErrorDisplay`; this ticket supplies only platform messages. Unknown codes fall back to escaped detail and the correlation reference. Use `mapProblemFields` from `components/forms/problem-fields.ts` to attach server validation messages to registered fields. Parse response `Retry-After` with `retryAfterSeconds` and pass the result to the display for 429/503. This does not automatically retry a mutation.

The TanStack choice and CSRF wording interpretation are proposals recorded in `docs/predev/07-Development-Plan/Deferred-Decisions/M1.md` (LATER-M1-027); lead approval remains required.
