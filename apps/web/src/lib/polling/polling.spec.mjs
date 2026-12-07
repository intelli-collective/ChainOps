import assert from "node:assert/strict";
import test from "node:test";
import { createPolledQuery } from "./polled-query.ts";
const { AbortController, AbortSignal, Response } = globalThis;

// Query core checks for a browser before starting interval timers. Use its actual
// observer with Node's fake clock, without adding another React test framework.
globalThis.window = {};
const { pollingIntervals, pollingOptions } = await import("./polling-options.ts");
const { QueryClient, QueryObserver } = await import("@tanstack/react-query");

test("[AC-T-P-024-01] polling makes no requests hidden, resumes visible, stops terminal and cleans up", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"] });
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  let visible = false;
  let terminal = false;
  let requests = 0;
  const options = () =>
    pollingOptions(
      {
        queryKey: ["run"],
        interval: 3_000,
        queryFn: async () => {
          requests++;
          return { terminal };
        },
        isTerminal: (data) => data.terminal,
      },
      () => visible,
    );
  const observer = new QueryObserver(client, options());
  const unsubscribe = observer.subscribe(() => {});
  const settle = async () => {
    for (let i = 0; i < 15; i++) await Promise.resolve();
  };
  t.mock.timers.tick(15_000);
  await settle();
  assert.equal(requests, 0);
  visible = true;
  observer.setOptions(options());
  await settle();
  assert.equal(requests, 1);
  t.mock.timers.tick(3_000);
  await settle();
  assert.equal(requests, 2);
  visible = false;
  // Even before React's visibility subscription applies its next options, no
  // interval request may start in a hidden tab.
  t.mock.timers.tick(3_000);
  await settle();
  assert.equal(requests, 2);
  observer.setOptions(options());
  t.mock.timers.tick(30_000);
  await settle();
  assert.equal(requests, 2);
  visible = true;
  terminal = true;
  observer.setOptions(options());
  await settle();
  assert.equal(requests, 3);
  t.mock.timers.tick(30_000);
  await settle();
  assert.equal(requests, 3);
  visible = false;
  observer.setOptions(options());
  visible = true;
  observer.setOptions(options());
  await settle();
  assert.equal(requests, 3);
  unsubscribe();
  client.clear();
  t.mock.timers.tick(30_000);
  await settle();
  assert.equal(requests, 3);
});

test("[ADR-003 r9] documented intervals and initially terminal data disable polling", () => {
  assert.deepEqual(pollingIntervals, { run: 3_000, list: 15_000, notifications: 30_000 });
  const options = pollingOptions(
    { queryKey: ["done"], queryFn: async () => "done", isTerminal: (data) => data === "done" },
    () => true,
  );
  assert.equal(options.enabled({ state: { data: "done" } }), false);
  assert.equal(options.refetchInterval({ state: { data: "done" } }), false);
  assert.equal(options.refetchInterval({ state: { data: undefined } }), 15_000);
});

test("[C-037] conditional GET reuses data on 304 and does not cache errors", async () => {
  const headers = [];
  let status = 200;
  const query = createPolledQuery(async (sent, signal) => {
    headers.push(sent);
    assert.ok(signal instanceof AbortSignal);
    return status === 200
      ? { data: { state: "running" }, response: new Response(null, { headers: { ETag: '"v1"' } }) }
      : { error: { code: "PLATFORM_NOT_FOUND" }, response: new Response(null, { status }) };
  });
  const context = { signal: new AbortController().signal };
  const initial = await query(context);
  status = 304;
  assert.equal(await query(context), initial);
  assert.deepEqual(headers, [{}, { "If-None-Match": '"v1"' }]);
  status = 404;
  await assert.rejects(query(context), {
    name: "ApiResponseError",
    problem: { code: "PLATFORM_NOT_FOUND" },
  });
  status = 200;
  await query(context);
  assert.deepEqual(headers.at(-1), {});
});

test("[C-037] polling stops after 403/404 and waits for Retry-After on 429/503", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"] });
  const { ApiResponseError } = await import("#api/response-error");
  const { intervalAfterError } = await import("./polling-options.ts");
  const failure = (status, headers = {}) =>
    new ApiResponseError({ code: "X" }, new Response(null, { status, headers }));
  assert.equal(intervalAfterError(failure(403), 3_000), false);
  assert.equal(intervalAfterError(failure(404), 3_000), false);
  assert.equal(intervalAfterError(failure(429, { "Retry-After": "20" }), 3_000), 20_000);
  assert.equal(intervalAfterError(failure(503), 3_000), 3_000);
  assert.equal(
    intervalAfterError(failure(429, { "Retry-After": "99999999" }), 3_000),
    2_147_483_647,
  );
  assert.equal(intervalAfterError(failure(500), 3_000), 3_000);
  assert.equal(intervalAfterError(new Error("network"), 3_000), 3_000);

  const settle = async () => {
    for (let i = 0; i < 15; i++) await Promise.resolve();
  };
  const run = async (error, seconds) => {
    const client = new QueryClient();
    let requests = 0;
    const observer = new QueryObserver(
      client,
      pollingOptions(
        {
          queryKey: ["failing", error.response.status],
          interval: 3_000,
          queryFn: async () => {
            requests++;
            throw error;
          },
          isTerminal: () => false,
        },
        () => true,
      ),
    );
    const unsubscribe = observer.subscribe(() => {});
    await settle();
    for (let i = 0; i < seconds / 3; i++) {
      t.mock.timers.tick(3_000);
      await settle();
    }
    unsubscribe();
    client.clear();
    return requests;
  };
  // A forbidden screen asks once, not every 3 s.
  assert.equal(await run(failure(403), 30), 1);
  // Retry-After 20 s: one first request, then one every 20 s (at 21 s in 30 s of ticks).
  assert.equal(await run(failure(429, { "Retry-After": "20" }), 30), 2);
});
