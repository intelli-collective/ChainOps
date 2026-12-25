import { afterEach, describe, expect, it, vi } from "vitest";
import { FetchSourceArchiveClient, SourceUnavailableError } from "./source-archive.client.js";

const SHA = "a".repeat(40);
const SIGNED = "https://codeload.github.com/o/r/legacy.tar.gz/sha?token=signed-placeholder";
const request = {
  token: "ghs_placeholder",
  fullName: "owner/repo",
  commitSha: SHA,
  maxBytes: 16,
  signal: new AbortController().signal,
};

describe("FetchSourceArchiveClient", () => {
  afterEach(() => vi.unstubAllGlobals());

  function github(...responses: Response[]) {
    const calls: Array<{ url: string; authorization: string | null; redirect?: string }> = [];
    vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
      calls.push({
        url,
        authorization: new Headers(init.headers).get("authorization"),
        redirect: init.redirect,
      });
      return Promise.resolve(responses.shift()!);
    });
    return calls;
  }
  const redirect = () => new Response(null, { status: 302, headers: { location: SIGNED } });

  it("[AC-M1.4.F01] asks for the exact commit and sends no token to the signed address", async () => {
    const calls = github(redirect(), new Response("tarball"));
    const bytes = await new FetchSourceArchiveClient().download(request);
    expect(Buffer.from(bytes).toString()).toBe("tarball");
    expect(calls).toEqual([
      {
        url: `https://api.github.com/repos/owner/repo/tarball/${SHA}`,
        authorization: "Bearer ghs_placeholder",
        redirect: "manual",
      },
      { url: SIGNED, authorization: null, redirect: "error" },
    ]);
  });

  it.each([
    ["a commit that no longer exists", [new Response(null, { status: 404 })]],
    [
      "a redirect to another host",
      [new Response(null, { status: 302, headers: { location: "https://example.com/x" } })],
    ],
    ["an archive over the cap", [redirect(), new Response("x".repeat(17))]],
  ])("[AC-M1.4.F01] refuses %s", async (_name, responses) => {
    github(...responses);
    await expect(new FetchSourceArchiveClient().download(request)).rejects.toThrow(
      SourceUnavailableError,
    );
  });

  it("[AC-M1.4.F01] reports a 404 from the signed address as a missing commit", async () => {
    github(redirect(), new Response(null, { status: 404 }));
    await expect(new FetchSourceArchiveClient().download(request)).rejects.toMatchObject({
      reason: "not_found",
    });
  });

  const head = { token: "ghs_placeholder", fullName: "owner/repo", branch: "main" };
  const signal = new AbortController().signal;

  it("[AC-M1.4.F01] reads the head commit of a branch", async () => {
    const calls = github(Response.json({ name: "main", commit: { sha: SHA } }));
    await expect(new FetchSourceArchiveClient().resolveHead({ ...head, signal })).resolves.toBe(
      SHA,
    );
    expect(calls[0]).toMatchObject({
      url: "https://api.github.com/repos/owner/repo/branches/main",
      authorization: "Bearer ghs_placeholder",
    });
  });

  it.each([
    ["a missing branch", new Response(null, { status: 404 }), "not_found"],
    ["an answer with no commit", Response.json({ name: "main" }), "unreachable"],
    ["a refused token", new Response(null, { status: 401 }), "unreachable"],
  ])("[AC-M1.4.F01] resolves no commit from %s", async (_name, response, reason) => {
    github(response);
    await expect(
      new FetchSourceArchiveClient().resolveHead({ ...head, signal }),
    ).rejects.toMatchObject({ reason });
  });

  it("[AC-M1.4.F01] never puts an address or the token in the error", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new Error(`failed: ${SIGNED}`)));
    const error = await new FetchSourceArchiveClient().download(request).catch((e: unknown) => e);
    expect(String(error)).not.toContain("signed-placeholder");
    expect((error as Error).cause).toBeUndefined();
  });
});
