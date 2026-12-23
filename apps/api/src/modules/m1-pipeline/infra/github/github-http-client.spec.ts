import { afterEach, describe, expect, it, vi } from "vitest";
import { UnavailableError } from "../../../../platform/errors/platform.error.js";
import { githubFetch, githubJson, GITHUB_TIMEOUT_MS } from "./github-http-client.js";

afterEach(() => vi.unstubAllGlobals());

describe("githubFetch", () => {
  it("[#523] sends a deadline so a request can't hang forever", async () => {
    let signal: AbortSignal | undefined;
    vi.stubGlobal("fetch", (_url: string, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return Promise.resolve(Response.json({}));
    });

    await githubFetch("https://api.github.com/x");

    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal?.aborted).toBe(false);
  });

  it('[#523] maps a network failure to UnavailableError("github"), never the raw cause', async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new Error("secret-bearing message")));

    await expect(githubFetch("https://api.github.com/x")).rejects.toMatchObject(
      new UnavailableError("github"),
    );
  });

  it('[#523] maps an abort (timeout firing) to UnavailableError("github")', async () => {
    vi.stubGlobal("fetch", (_url: string, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () =>
          reject(new Error("This operation was aborted")),
        );
      });
    });

    // Fires the real signal githubFetch builds; we just don't wait the full 5s to see it happen.
    const spy = vi.spyOn(AbortSignal, "timeout").mockReturnValue(AbortSignal.timeout(1));
    try {
      await expect(githubFetch("https://api.github.com/x")).rejects.toMatchObject(
        new UnavailableError("github"),
      );
    } finally {
      spy.mockRestore();
    }
  });

  it("[#523] uses the same timeout for every call", () => {
    expect(GITHUB_TIMEOUT_MS).toBe(5_000);
  });
});

describe("githubJson", () => {
  it("[#523] parses a well-formed body", async () => {
    await expect(githubJson(Response.json({ ok: true }))).resolves.toEqual({ ok: true });
  });

  it('[#523] maps a malformed body to UnavailableError("github")', async () => {
    await expect(githubJson(new Response("not json"))).rejects.toMatchObject(
      new UnavailableError("github"),
    );
  });
});
