import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { createBrowserApiClient } from "./client.ts";
import { ErrorDisplay, retryAfterSeconds, toErrorDisplay } from "./error-display.tsx";
import { createQueryClient } from "./query-provider.tsx";
const { Response } = globalThis;

const problem = (props = {}) => ({
  status: 403,
  code: "M5_FORBIDDEN",
  detail: "You cannot perform this action.",
  correlationId: "synthetic",
  ...props,
});

test("[AC-T-P-024-02] a 403 renders the forbidden state and owner reason messages", () => {
  const html = render(
    h(ErrorDisplay, {
      problem: problem({ denialReasons: [{ code: "ROLE_INSUFFICIENT", message: "Denied" }] }),
      tables: [
        {
          M5_FORBIDDEN: "This action is unavailable.",
          ROLE_INSUFFICIENT: "Ask a project administrator.",
        },
      ],
    }),
  );
  assert.match(html, />Forbidden</);
  assert.match(html, /This action is unavailable/);
  assert.match(html, /Ask a project administrator/);
  assert.doesNotMatch(html, /Request failed/);
});

test("[C-037] unknown codes escape detail and reference, and 404 never reveals visibility", () => {
  const html = render(
    h(ErrorDisplay, {
      problem: problem({ code: "FUTURE_CODE", detail: "<script>unsafe</script>" }),
    }),
  );
  assert.match(html, /&lt;script&gt;unsafe&lt;\/script&gt;/);
  assert.match(html, /Reference <code>synthetic/);
  assert.doesNotMatch(html, /<script>/);
  const missing = toErrorDisplay(
    problem({ status: 404, detail: "private", code: "PLATFORM_NOT_FOUND" }),
  );
  assert.equal(missing.message, "Not found, or you don't have access.");
});

test("[C-037] field paths retain duplicates and prototype-like names safely", () => {
  const result = toErrorDisplay(
    problem({
      errors: [
        { path: "items.0.name", message: "Required" },
        { path: "items.0.name", message: "Too long" },
        { path: "__proto__", message: "Invalid" },
      ],
    }),
  );
  assert.equal(result.fieldErrors["items.0.name"], "Required Too long");
  assert.equal(result.fieldErrors.__proto__, "Invalid");
  assert.equal(Object.getPrototypeOf(result.fieldErrors), null);
  assert.equal(toErrorDisplay(problem({ code: "toString", detail: "Unknown" })).message, "Unknown");
});

test("[C-037] server failures retain references and Retry-After supports seconds and HTTP dates", () => {
  const now = Date.UTC(2026, 11, 7, 12);
  assert.equal(retryAfterSeconds("12", now), 12);
  assert.equal(retryAfterSeconds("Mon, 07 Dec 2026 12:00:30 GMT", now), 30);
  for (const invalid of [null, "", "-1", "1.5", "invalid"])
    assert.equal(retryAfterSeconds(invalid, now), null);
  const display = toErrorDisplay(problem({ status: 503, code: "PLATFORM_UNAVAILABLE" }), [], 30);
  assert.equal(display.correlationId, "synthetic");
  assert.equal(display.retryAfterSeconds, 30);
  assert.equal(toErrorDisplay(problem(), [], 30).retryAfterSeconds, null);
});

test("[ADR-019 r3] typed client keeps same-origin browser CSRF semantics", async () => {
  const client = createBrowserApiClient(
    () => ({ origin: "https://chainops.test", returnPath: "/account", redirect() {} }),
    "https://chainops.test",
  );
  let seen;
  await client.GET("/api/v1/health/live", {
    fetch: async (request) => {
      seen = request;
      return Response.json({ status: "ok" });
    },
  });
  assert.equal(seen.credentials, "same-origin");
  assert.equal(seen.mode, "same-origin");
  assert.equal(seen.redirect, "error");
  assert.equal(seen.headers.has("Sec-Fetch-Site"), false);
  assert.equal(seen.headers.has("X-CSRF-Token"), false);
  const foreign = createBrowserApiClient(
    () => ({ origin: "https://chainops.test", returnPath: "/", redirect() {} }),
    "https://other.test",
  );
  await assert.rejects(
    foreign.GET("/api/v1/health/live", {
      fetch: () => assert.fail("must not call another origin"),
    }),
    /same origin/,
  );
});

test("[C-037] 401 redirects with a local return path and does not loop on sign-in", async () => {
  const redirects = [];
  let path = "/orgs/team?filter=active";
  const client = createBrowserApiClient(
    () => ({
      origin: "https://chainops.test",
      returnPath: path,
      redirect: (value) => redirects.push(value),
    }),
    "https://chainops.test",
  );
  const fetch = async () => Response.json(problem({ status: 401 }), { status: 401 });
  await client.GET("/api/v1/health/live", { fetch });
  assert.equal(redirects[0], "/sign-in?returnTo=%2Forgs%2Fteam%3Ffilter%3Dactive");
  path = "/sign-in?returnTo=%2Faccount";
  await client.GET("/api/v1/health/live", { fetch });
  assert.equal(redirects.length, 1);
  path = "//external.test";
  await client.GET("/api/v1/health/live", { fetch });
  assert.equal(redirects[1], "/sign-in?returnTo=%2F");
  // A wrong setup token is a 401 on a page without a session (ADR-016 r6.1).
  await client.GET("/api/v1/setup/status", { fetch });
  assert.equal(redirects.length, 2);
});

test("[T-P-024] query clients are isolated and do not retry errors or mutations", () => {
  const first = createQueryClient();
  const second = createQueryClient();
  first.setQueryData(["private"], "first user");
  assert.equal(second.getQueryData(["private"]), undefined);
  assert.equal(first.getDefaultOptions().queries.retry, false);
  assert.equal(first.getDefaultOptions().mutations.retry, false);
  first.clear();
  second.clear();
});
