import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { GitHubSyncService } from "./github-sync.service.js";
import type { GitHubLiveAccess } from "./installation-status.service.js";

const { privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});

function build(live: GitHubLiveAccess, list = () => Promise.resolve([repo])) {
  const calls: string[] = [];
  const sync = new GitHubSyncService(
    {} as never,
    { getCredentials: () => Promise.resolve({ appId: 1, privateKey }) } as never,
    {
      forgetApiToken: () => calls.push("forget"),
      getApiToken: () => {
        calls.push("mint");
        return Promise.resolve({ token: "test-token" });
      },
    } as never,
    {} as never,
    { probe: () => Promise.resolve(live), countRepositories: vi.fn() },
    { listInstallationRepositories: list, hasBranch: vi.fn() },
  );
  return { sync, calls };
}

const repo = { githubRepoId: 7n, fullName: "o/r", defaultBranch: "main" };

describe("GitHubSyncService.readSnapshot (#159)", () => {
  it.each(["removed", "suspended"] as const)(
    "[AC-#159] reports %s without listing",
    async (kind) => {
      const live: GitHubLiveAccess = kind === "removed" ? { kind } : { kind, manageUrl: null };
      const list = vi.fn();
      await expect(build(live, list).sync.readSnapshot(1n)).resolves.toEqual({ kind });
      expect(list).not.toHaveBeenCalled();
    },
  );

  it("[AC-#159] drops the cached token before listing what is granted", async () => {
    const { sync, calls } = build({ kind: "granted", manageUrl: null });
    await expect(sync.readSnapshot(1n)).resolves.toEqual({
      kind: "granted",
      githubRepoIds: new Set([7n]),
    });
    expect(calls).toEqual(["forget", "mint"]);
  });

  it("[AC-#159] throws when the listing fails, so nothing is disconnected", async () => {
    const { sync } = build({ kind: "granted", manageUrl: null }, () =>
      Promise.reject(new UnavailableError("github")),
    );
    await expect(sync.readSnapshot(1n)).rejects.toThrow(UnavailableError);
  });
});
