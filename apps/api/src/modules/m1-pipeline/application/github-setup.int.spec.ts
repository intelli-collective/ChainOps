import { type LoggerService } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { randomBytes } from "node:crypto";
import { Writable } from "node:stream";
import pino from "pino";
import { describe, expect, it } from "vitest";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { loggerOptions } from "../../../platform/logging/logger.options.js";
import { DataEncryptionService } from "../infra/crypto/envelope-encryption.js";
import { GithubAppCredentialsRepository } from "../infra/github-app-credentials.repository.js";
import { githubAppCredentials } from "../infra/tables/github-app-credentials.table.js";
import { GithubSetupService, type GitHubManifestClient } from "./github-setup.service.js";

const INSTALL_ID = "00000000-0000-4000-8000-000000000000";
const DATA_KEY = randomBytes(32).toString("base64");
const SETUP_TOKEN = "<CHAINOPS_SETUP_TOKEN_TEST_32_BYTES_MIN>";
const TEST_PEM =
  "-----BEGIN RSA PRIVATE KEY-----\nTEST_PEM_PLACEHOLDER\n-----END RSA PRIVATE KEY-----";
const TEST_CLIENT_SECRET = "test-client-secret-placeholder";
const TEST_WEBHOOK_SECRET = "test-webhook-secret-placeholder";

function makeConfig(overrides: Record<string, unknown> = {}): ConfigService {
  return new ConfigService({
    CHAINOPS_INSTALL_ID: INSTALL_ID,
    CHAINOPS_DATA_KEY: DATA_KEY,
    CHAINOPS_SETUP_TOKEN: SETUP_TOKEN,
    ...overrides,
  });
}

function makeDb(tx: Tx): DatabaseService {
  return {
    withTransaction: <T>(operation: (t: Tx) => Promise<T>) => operation(tx),
  } as unknown as DatabaseService;
}

function makeManifestClient(shouldFail = false): GitHubManifestClient {
  return {
    exchangeCode: () => {
      if (shouldFail) return Promise.reject(new Error("network timeout"));
      return Promise.resolve({
        appId: 987654,
        slug: "chainops-test-app",
        clientId: "Iv1.testclientid",
        clientSecret: TEST_CLIENT_SECRET,
        webhookSecret: TEST_WEBHOOK_SECRET,
        pem: TEST_PEM,
      });
    },
  };
}

function makePinoLoggerAdapter(pinoInstance: pino.Logger): LoggerService {
  return {
    log: (msg: unknown) => pinoInstance.info(msg),
    error: (msg: unknown) => pinoInstance.error(msg),
    warn: (msg: unknown) => pinoInstance.warn(msg),
    debug: (msg: unknown) => pinoInstance.debug(msg),
    verbose: (msg: unknown) => pinoInstance.trace(msg),
  };
}

describe("GitHub App first-run setup (T-M1-003)", () => {
  it("[AC-T-M1-003] replaces prior unconsumed state on restart, recovers from exchange failure, and locks after completion", () =>
    withRollbackTx(async (tx) => {
      const config = makeConfig();
      const repo = new GithubAppCredentialsRepository();
      const crypto = new DataEncryptionService(config);

      // 1. Failing exchangeCode maps to UnavailableError("github") and allows /setup/start again.
      const failingService = new GithubSetupService(
        makeDb(tx),
        repo,
        crypto,
        config,
        makeManifestClient(true),
      );
      expect(await failingService.getStatus()).toEqual({ configured: false });

      const wrong = await failingService.startSetup("wrong-token-value-at-least-32-bytes-long");
      expect(wrong.ok).toBe(false);
      if (!wrong.ok) expect(wrong.error.code).toBe("M1_SETUP_TOKEN_INVALID");

      const first = await failingService.startSetup(SETUP_TOKEN);
      expect(first.ok).toBe(true);
      if (!first.ok) return;

      // Second /setup/start replaces the session and invalidates the first state.
      const second = await failingService.startSetup(SETUP_TOKEN);
      expect(second.ok).toBe(true);
      if (!second.ok) return;
      expect(second.value.state).not.toBe(first.value.state);

      const oldStateAttempt = await failingService.completeSetup({
        state: first.value.state,
        code: "manifest-code-old",
      });
      expect(oldStateAttempt.ok).toBe(false);
      if (!oldStateAttempt.ok) expect(oldStateAttempt.error.code).toBe("M1_SETUP_TOKEN_INVALID");

      await expect(
        failingService.completeSetup({ state: second.value.state, code: "manifest-code-fail" }),
      ).rejects.toThrow(UnavailableError);

      // 2. Retry /setup/start + /setup/complete with working manifest client succeeds.
      const service = new GithubSetupService(
        makeDb(tx),
        repo,
        crypto,
        config,
        makeManifestClient(false),
      );
      const third = await service.startSetup(SETUP_TOKEN);
      expect(third.ok).toBe(true);
      if (!third.ok) return;

      const completed = await service.completeSetup({
        state: third.value.state,
        code: "manifest-code-1",
      });
      expect(completed).toEqual({
        ok: true,
        value: { appId: 987654, appSlug: "chainops-test-app" },
      });
      expect(await service.getStatus()).toEqual({ configured: true });

      const afterComplete = await service.startSetup(SETUP_TOKEN);
      expect(afterComplete.ok).toBe(false);
      if (!afterComplete.ok) expect(afterComplete.error.code).toBe("M1_SETUP_ALREADY_COMPLETED");

      const replayComplete = await service.completeSetup({
        state: third.value.state,
        code: "manifest-code-1",
      });
      expect(replayComplete.ok).toBe(false);
      if (!replayComplete.ok) expect(replayComplete.error.code).toBe("M1_SETUP_ALREADY_COMPLETED");

      const [stored] = await tx.select().from(githubAppCredentials).limit(1);
      expect(stored?.clientSecretEnc).toMatch(/^v1\.k1\./);
      expect(stored?.clientSecretEnc).not.toContain(TEST_CLIENT_SECRET);
      expect(stored?.webhookSecretEnc).not.toContain(TEST_WEBHOOK_SECRET);
      expect(stored?.privateKeyEnc).not.toContain("TEST_PEM_PLACEHOLDER");

      const decrypted = await service.getCredentials();
      expect(decrypted).toEqual({
        appId: 987654,
        appSlug: "chainops-test-app",
        clientId: "Iv1.testclientid",
        clientSecret: TEST_CLIENT_SECRET,
        webhookSecret: TEST_WEBHOOK_SECRET,
        privateKey: TEST_PEM,
      });
    }));

  it("[AC-T-M1-003] keeps setup token, PEM, webhook secret, and client secret absent from real service logs", () =>
    withRollbackTx(async (tx) => {
      let logs = "";
      const sink = new Writable({
        write(chunk, _encoding, callback) {
          logs += String(chunk);
          callback();
        },
      });
      // Empty secrets list so maskSecrets cannot hide an accidental leak by GithubSetupService.
      const pinoInstance = pino(
        loggerOptions("api", { LOG_LEVEL: "info", CHAINOPS_LOG_FORMAT: "json" }, []),
        sink,
      );
      const loggerAdapter = makePinoLoggerAdapter(pinoInstance);

      const config = makeConfig();
      const repo = new GithubAppCredentialsRepository();
      const crypto = new DataEncryptionService(config);

      const failingService = new GithubSetupService(
        makeDb(tx),
        repo,
        crypto,
        config,
        makeManifestClient(true),
        loggerAdapter,
      );
      await failingService.startSetup("wrong-token-value-at-least-32-bytes-long");
      await failingService.completeSetup({ state: "invalid-state", code: "bad-code" });
      const startedBeforeFail = await failingService.startSetup(SETUP_TOKEN);
      expect(startedBeforeFail.ok).toBe(true);
      if (startedBeforeFail.ok) {
        await expect(
          failingService.completeSetup({ state: startedBeforeFail.value.state, code: "fail-code" }),
        ).rejects.toThrow(UnavailableError);
      }

      const service = new GithubSetupService(
        makeDb(tx),
        repo,
        crypto,
        config,
        makeManifestClient(false),
        loggerAdapter,
      );
      const started = await service.startSetup(SETUP_TOKEN);
      expect(started.ok).toBe(true);
      if (!started.ok) return;

      const completed = await service.completeSetup({
        state: started.value.state,
        code: "manifest-code-2",
      });
      expect(completed.ok).toBe(true);

      expect(logs).toContain("987654");
      expect(logs).not.toContain(SETUP_TOKEN);
      expect(logs).not.toContain(DATA_KEY);
      expect(logs).not.toContain(TEST_PEM);
      expect(logs).not.toContain("TEST_PEM_PLACEHOLDER");
      expect(logs).not.toContain(TEST_CLIENT_SECRET);
      expect(logs).not.toContain(TEST_WEBHOOK_SECRET);
    }));
});
