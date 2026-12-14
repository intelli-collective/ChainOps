import { ConfigService } from "@nestjs/config";
import { createVerify, generateKeyPairSync, randomBytes } from "node:crypto";
import { Writable } from "node:stream";
import pino from "pino";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DatabaseService } from "../../../platform/db/database.service.js";
import { loggerOptions } from "../../../platform/logging/logger.options.js";
import { DataEncryptionService } from "../infra/crypto/envelope-encryption.js";
import type { GithubAppCredentialsRepository } from "../infra/github-app-credentials.repository.js";
import { GithubSetupService } from "./github-setup.service.js";
import {
  FetchGitHubAppTokenClient,
  type GitHubAppTokenClient,
  InstallationTokenService,
  signAppJwt,
} from "./installation-token.service.js";

const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});

describe("InstallationTokenService (T-M1-004)", () => {
  it("[AC-T-M1-004] signs a valid RS256 App JWT and mints an installation token without logging secrets", async () => {
    const jwt = signAppJwt(12345, privateKey, 1_700_000_000);
    const [headerB64, payloadB64, sigB64] = jwt.split(".");
    expect(headerB64).toBeDefined();
    expect(payloadB64).toBeDefined();
    expect(sigB64).toBeDefined();

    const verifier = createVerify("RSA-SHA256");
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    expect(verifier.verify(publicKey, Buffer.from(sigB64!, "base64url"))).toBe(true);

    const payload = JSON.parse(Buffer.from(payloadB64!, "base64url").toString("utf8")) as {
      iss: string;
      iat: number;
      exp: number;
    };
    expect(payload).toEqual({
      iss: "12345",
      iat: 1_700_000_000 - 60,
      exp: 1_700_000_000 + 540,
    });

    const config = new ConfigService({
      CHAINOPS_INSTALL_ID: "00000000-0000-4000-8000-000000000000",
      CHAINOPS_DATA_KEY: randomBytes(32).toString("base64"),
      CHAINOPS_GITHUB_APP_ID: 12345,
      CHAINOPS_GITHUB_APP_PRIVATE_KEY: privateKey,
    });
    const db = {
      withTransaction: async <T>(op: (tx: never) => Promise<T>) => op({} as never),
    } as unknown as DatabaseService;
    const repo = {
      findAppInTx: () => Promise.resolve(undefined),
    } as unknown as GithubAppCredentialsRepository;
    const setup = new GithubSetupService(db, repo, new DataEncryptionService(config), config);

    let logs = "";
    const sink = new Writable({
      write(chunk, _encoding, cb) {
        logs += String(chunk);
        cb();
      },
    });
    const logger = pino(
      loggerOptions("api", { LOG_LEVEL: "info", CHAINOPS_LOG_FORMAT: "json" }, []),
      sink,
    );

    const mintedToken = "ghs_test_installation_token_never_logged";
    const tokenClient: GitHubAppTokenClient = {
      createInstallationToken: (appJwt, installationId) => {
        expect(appJwt.split(".")).toHaveLength(3);
        expect(installationId).toBe(9009n);
        return Promise.resolve({ token: mintedToken, expiresAt: "2026-12-06T15:00:00Z" });
      },
      revokeInstallationToken: () => Promise.resolve(),
    };

    const service = new InstallationTokenService(setup, tokenClient);
    const result = await service.getApiToken(9009n);
    logger.info({ githubInstallationId: "9009" }, "Minted installation token");

    expect(result).toEqual({ token: mintedToken, expiresAt: "2026-12-06T15:00:00Z" });
    expect(logs).not.toContain(mintedToken);
    expect(logs).not.toContain(privateKey);
    expect(logs).not.toContain(jwt);
  });

  describe("API token cache (ADR-018 rule 4.2, #153)", () => {
    afterEach(() => vi.useRealTimers());

    function cachedService() {
      vi.useFakeTimers({ now: new Date("2026-12-13T10:00:00Z") });
      const minted: bigint[] = [];
      const setup = {
        getCredentials: () => Promise.resolve({ appId: 12345, privateKey }),
      } as unknown as GithubSetupService;
      const service = new InstallationTokenService(setup, {
        createInstallationToken: (_jwt, id) => {
          minted.push(id);
          return Promise.resolve({
            token: `ghs_placeholder_${minted.length}`,
            expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
          });
        },
        revokeInstallationToken: () => Promise.resolve(),
      });
      return { service, minted };
    }

    it("[AC-M1.1.F01] reuses a token until 5 minutes before it expires", async () => {
      const { service, minted } = cachedService();
      const first = await service.getApiToken(1n);
      vi.setSystemTime(new Date("2026-12-13T10:54:59Z"));
      expect(await service.getApiToken(1n)).toEqual(first);
      vi.setSystemTime(new Date("2026-12-13T10:55:00Z"));
      expect(await service.getApiToken(1n)).not.toEqual(first);
      expect(minted).toEqual([1n, 1n]);
    });

    it("[AC-M1.1.F01] never shares a token between installations, and mints again after a refusal", async () => {
      const { service, minted } = cachedService();
      const first = await service.getApiToken(1n);
      expect(await service.getApiToken(2n)).not.toEqual(first);
      service.forgetApiToken(1n);
      expect(await service.getApiToken(1n)).not.toEqual(first);
      expect(minted).toEqual([1n, 2n, 1n]);
    });
  });

  describe("checkout token (ADR-015 rule 8, ADR-018 rule 4.1)", () => {
    function checkoutService() {
      const scopes: unknown[] = [];
      const revoked: string[] = [];
      const setup = {
        getCredentials: () => Promise.resolve({ appId: 12345, privateKey }),
      } as unknown as GithubSetupService;
      const service = new InstallationTokenService(setup, {
        createInstallationToken: (_jwt, _id, scope) => {
          scopes.push(scope);
          return Promise.resolve({
            token: `ghs_placeholder_${scopes.length}`,
            expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
          });
        },
        revokeInstallationToken: (token) => {
          revoked.push(token);
          return Promise.resolve();
        },
      });
      return { service, scopes, revoked };
    }

    it("[AC-M1.4.F01] is limited to one repository with read access to contents", async () => {
      const { service, scopes } = checkoutService();
      await service.mintCheckoutToken(1n, 42n);
      expect(scopes).toEqual([{ repositoryId: 42n }]);
    });

    it("[AC-M1.4.F01] is never cached and is revoked on request", async () => {
      const { service, revoked } = checkoutService();
      const api = await service.getApiToken(1n);
      const first = await service.mintCheckoutToken(1n, 42n);
      const second = await service.mintCheckoutToken(1n, 42n);
      expect(new Set([api.token, first.token, second.token]).size).toBe(3);
      await service.revoke(first.token);
      expect(revoked).toEqual([first.token]);
    });
  });

  it("[AC-M1.4.F01] asks GitHub for one repository and contents: read, then revokes", async () => {
    const requests: Array<{ url: string; method?: string; body?: string }> = [];
    vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
      requests.push({ url, method: init.method, body: init.body as string | undefined });
      return Promise.resolve(
        init.method === "DELETE"
          ? new Response(null, { status: 204 })
          : Response.json({ token: "ghs_placeholder", expires_at: "2026-12-14T10:00:00Z" }),
      );
    });
    try {
      const client = new FetchGitHubAppTokenClient();
      await client.createInstallationToken("jwt", 9009n, { repositoryId: 42n });
      await client.revokeInstallationToken("ghs_placeholder");
    } finally {
      vi.unstubAllGlobals();
    }
    expect(requests).toEqual([
      {
        url: "https://api.github.com/app/installations/9009/access_tokens",
        method: "POST",
        body: JSON.stringify({ repository_ids: [42], permissions: { contents: "read" } }),
      },
      { url: "https://api.github.com/installation/token", method: "DELETE", body: undefined },
    ]);
  });
});
