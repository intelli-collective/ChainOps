import { describe, expect, expectTypeOf, it } from "vitest";
import { api, createApiClient } from "./index.js";

/** A fetch that answers every request like the api's liveness probe. */
function probeFetch(seen: Request[]) {
  return (request: Request) => {
    seen.push(request);
    return Promise.resolve(
      new Response(JSON.stringify({ status: "ok" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
  };
}

describe("api-client (T-P-015)", () => {
  it("[AC-T-P-015-02] gives apps/web a typed call for /api/v1/health/live", async () => {
    const seen: Request[] = [];
    const client = createApiClient("http://api.test");

    const { data, error } = await client.GET("/api/v1/health/live", { fetch: probeFetch(seen) });

    expectTypeOf(data).toEqualTypeOf<{ status: "ok" } | undefined>();
    expect(error).toBeUndefined();
    expect(data).toEqual({ status: "ok" });
    expect(seen[0]?.url).toBe("http://api.test/api/v1/health/live");
    expect(seen[0]?.credentials).toBe("same-origin");
  });

  it("rejects paths the api does not have, at compile time", () => {
    // @ts-expect-error: not a route in openapi.json
    expectTypeOf(api.GET).toBeCallableWith("/api/v1/not-a-route");
  });
});
