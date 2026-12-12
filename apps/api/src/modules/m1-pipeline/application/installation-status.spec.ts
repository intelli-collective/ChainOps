import { afterEach, describe, expect, it, vi } from "vitest";
import { FetchGitHubInstallationProbe } from "./installation-status.service.js";

const HTML_URL = "https://github.com/organizations/acme/settings/installations/7";

/** Answers GitHub calls by path; records what was called. */
function stubGitHub(answers: Record<string, { status?: number; body?: unknown } | Error>) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", (input: string) => {
    const path = new URL(input).pathname;
    calls.push(path);
    const answer = answers[path];
    if (!answer) return Promise.reject(new Error(`unexpected call ${path}`));
    if (answer instanceof Error) return Promise.reject(answer);
    return Promise.resolve(Response.json(answer.body ?? {}, { status: answer.status ?? 200 }));
  });
  return calls;
}

describe("FetchGitHubInstallationProbe (#153)", () => {
  afterEach(() => vi.unstubAllGlobals());
  const probe = () => new FetchGitHubInstallationProbe().probe("jwt", 7n);

  it("[AC-M1.1.F01] returns granted access, the manage link and the repository count", async () => {
    stubGitHub({
      "/app/installations/7": { body: { html_url: HTML_URL, suspended_at: null } },
      "/installation/repositories": { body: { total_count: 4 } },
    });
    expect(await probe()).toEqual({ kind: "granted", manageUrl: HTML_URL });
    expect(await new FetchGitHubInstallationProbe().countRepositories("ghs_placeholder")).toBe(4);
  });

  it("[AC-M1.1.F02] 404 means the App was uninstalled", async () => {
    stubGitHub({ "/app/installations/7": { status: 404 } });
    expect(await probe()).toEqual({ kind: "removed" });
  });

  it("[AC-M1.1.F02] reports a suspended installation", async () => {
    const calls = stubGitHub({
      "/app/installations/7": {
        body: { html_url: HTML_URL, suspended_at: "2026-12-12T00:00:00Z" },
      },
    });
    expect(await probe()).toEqual({ kind: "suspended", manageUrl: HTML_URL });
    expect(calls).toEqual(["/app/installations/7"]);
  });

  it.each([401, 403, 500])("[AC-M1.1.F02] %i is no proof of removed access", async (status) => {
    stubGitHub({ "/app/installations/7": { status } });
    await expect(probe()).rejects.toThrow();
  });

  it("[AC-M1.1.F01] drops a manage link that does not lead to GitHub", async () => {
    stubGitHub({ "/app/installations/7": { body: { html_url: "https://evil.example/x" } } });
    expect(await probe()).toEqual({ kind: "granted", manageUrl: null });
  });

  it.each([{ status: 401 }, { body: {} }, new Error("timeout")])(
    "[AC-M1.1.F01] a count that GitHub does not give is an error, not zero (%#)",
    async (answer) => {
      stubGitHub({ "/installation/repositories": answer });
      await expect(
        new FetchGitHubInstallationProbe().countRepositories("ghs_placeholder"),
      ).rejects.toThrow();
    },
  );
});
