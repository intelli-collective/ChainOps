import { afterEach, describe, expect, it, vi } from "vitest";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { FetchGitHubOAuthClient } from "./installation.service.js";

describe("FetchGitHubOAuthClient.listInstallations (#153)", () => {
  afterEach(() => vi.unstubAllGlobals());

  const list = (answer: () => Promise<Response>) => {
    const fetchStub = vi.fn(answer);
    vi.stubGlobal("fetch", fetchStub);
    return { fetchStub, result: new FetchGitHubOAuthClient().listInstallations("ghu_placeholder") };
  };

  it("[AC-T-M1-004] reads the ID, account and repository access of each installation", async () => {
    const { fetchStub, result } = list(() =>
      Promise.resolve(
        Response.json({
          installations: [
            { id: 7, account: { login: "acme" }, repository_selection: "all" },
            { id: 9, account: { login: "other" }, repository_selection: "selected" },
            { id: 11, account: null },
          ],
        }),
      ),
    );
    expect(await result).toEqual([
      { githubInstallationId: 7n, accountLogin: "acme", repoAccess: "all" },
      { githubInstallationId: 9n, accountLogin: "other", repoAccess: "selected" },
      { githubInstallationId: 11n, accountLogin: "unknown", repoAccess: "selected" },
    ]);
    expect(fetchStub).toHaveBeenCalledWith(
      "https://api.github.com/user/installations?per_page=100",
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer ghu_placeholder" }) as unknown,
      }),
    );
  });

  it("[AC-T-M1-004] an empty list means no installation", async () => {
    expect(await list(() => Promise.resolve(Response.json({ installations: [] }))).result).toEqual(
      [],
    );
  });

  it("[AC-T-M1-004] a refusal or network failure is an error, not an empty list", async () => {
    await expect(
      list(() => Promise.resolve(Response.json({}, { status: 401 }))).result,
    ).rejects.toThrow(UnavailableError);
    await expect(list(() => Promise.reject(new Error("offline"))).result).rejects.toThrow(
      UnavailableError,
    );
  });
});
