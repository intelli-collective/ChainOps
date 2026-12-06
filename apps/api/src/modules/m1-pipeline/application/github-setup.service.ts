// First-run GitHub App setup and encrypted credential storage (ADR-016 r6, ADR-018, OQ-16).
import { Inject, Injectable, Logger, type LoggerService, Optional } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Result } from "@chainops/contracts";
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { DataEncryptionService } from "../infra/crypto/envelope-encryption.js";
import { GithubAppCredentialsRepository } from "../infra/github-app-credentials.repository.js";

const TABLE_NAME = "pipeline.github_app_credentials";
const SETUP_STATE_BYTES = 32;
const SETUP_STATE_TTL_MS = 60 * 60 * 1000; // 1 hour (ADR-016 r6.2)

export interface GitHubManifestConversionResult {
  readonly appId: number;
  readonly slug: string;
  readonly clientId: string;
  readonly clientSecret: string;
  readonly webhookSecret: string;
  readonly pem: string;
}

export interface GitHubManifestClient {
  exchangeCode(code: string): Promise<GitHubManifestConversionResult>;
}

export const GITHUB_MANIFEST_CLIENT: unique symbol = Symbol.for(
  "chainops.m1.GITHUB_MANIFEST_CLIENT",
);
export const GITHUB_SETUP_LOGGER: unique symbol = Symbol.for("chainops.m1.GITHUB_SETUP_LOGGER");

export interface SetupStatus {
  readonly configured: boolean;
}

export interface SetupStartResult {
  readonly state: string;
  readonly expiresAt: string;
  readonly webhookProxyUrl?: string;
}

export interface SetupCompleteResult {
  readonly appId: number;
  readonly appSlug: string;
}

export interface DecryptedGitHubAppCredentials {
  readonly appId: number;
  readonly appSlug?: string;
  readonly clientId?: string;
  readonly clientSecret?: string;
  readonly webhookSecret?: string;
  readonly privateKey: string;
}

@Injectable()
export class FetchGitHubManifestClient implements GitHubManifestClient {
  async exchangeCode(code: string): Promise<GitHubManifestConversionResult> {
    let response: Response;
    try {
      response = await fetch(
        `https://api.github.com/app-manifests/${encodeURIComponent(code)}/conversions`,
        {
          method: "POST",
          headers: {
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
          },
        },
      );
    } catch {
      throw new UnavailableError("github");
    }
    if (!response.ok) {
      throw new UnavailableError("github");
    }
    const data = (await response.json()) as {
      id: number;
      slug: string;
      client_id: string;
      client_secret: string;
      webhook_secret: string;
      pem: string;
    };
    return {
      appId: data.id,
      slug: data.slug,
      clientId: data.client_id,
      clientSecret: data.client_secret,
      webhookSecret: data.webhook_secret,
      pem: data.pem,
    };
  }
}

function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function constantTimeTokenMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

@Injectable()
export class GithubSetupService {
  constructor(
    private readonly db: DatabaseService,
    private readonly repo: GithubAppCredentialsRepository,
    private readonly crypto: DataEncryptionService,
    private readonly config: ConfigService,
    @Optional()
    @Inject(GITHUB_MANIFEST_CLIENT)
    private readonly manifestClient: GitHubManifestClient = new FetchGitHubManifestClient(),
    @Optional()
    @Inject(GITHUB_SETUP_LOGGER)
    private readonly logger: LoggerService = new Logger(GithubSetupService.name),
  ) {}

  async getStatus(): Promise<SetupStatus> {
    if (this.hasEnvOverrideApp()) return { configured: true };
    const exists = await this.db.withTransaction((tx) => this.repo.hasAppInTx(tx));
    return { configured: exists };
  }

  async startSetup(setupToken: string): Promise<Result<SetupStartResult>> {
    if (this.hasEnvOverrideApp()) {
      return fail("conflict", "M1_SETUP_ALREADY_COMPLETED", "The GitHub App is already set up.");
    }

    const expectedToken = this.config.get<string>("CHAINOPS_SETUP_TOKEN");
    if (!expectedToken || !constantTimeTokenMatch(setupToken, expectedToken)) {
      return fail("denied", "M1_SETUP_TOKEN_INVALID", "Setup token missing or wrong.");
    }

    const state = randomBytes(SETUP_STATE_BYTES).toString("base64url");
    const stateHash = sha256Hex(state);
    const expiresAt = new Date(Date.now() + SETUP_STATE_TTL_MS);

    const outcome = await this.db.withTransaction(async (tx) => {
      if (await this.repo.hasAppInTx(tx)) {
        return { kind: "already_completed" as const };
      }
      // ASSUMPTION: CHAINOPS_SETUP_TOKEN stays usable until an App exists (ADR-016 r6.1). Each
      // /setup/start replaces the single session row on singleton_key with a fresh 1-hour state,
      // invalidating any previous unconsumed state (ADR-016 r6.2).
      await this.repo.createSetupSessionInTx(tx, stateHash, expiresAt);
      return { kind: "ok" as const };
    });

    if (outcome.kind === "already_completed") {
      return fail("conflict", "M1_SETUP_ALREADY_COMPLETED", "The GitHub App is already set up.");
    }

    const webhookProxyUrl = this.config.get<string>("CHAINOPS_WEBHOOK_PROXY_URL");
    return ok({
      state,
      expiresAt: expiresAt.toISOString(),
      ...(webhookProxyUrl ? { webhookProxyUrl } : {}),
    });
  }

  async completeSetup(input: {
    readonly state: string;
    readonly code: string;
  }): Promise<Result<SetupCompleteResult>> {
    if (this.hasEnvOverrideApp()) {
      return fail("conflict", "M1_SETUP_ALREADY_COMPLETED", "The GitHub App is already set up.");
    }

    const stateHash = sha256Hex(input.state);
    const now = new Date();

    const preCheck = await this.db.withTransaction(async (tx) => {
      if (await this.repo.hasAppInTx(tx)) {
        return { kind: "already_completed" as const };
      }
      const consumed = await this.repo.consumeSetupSessionInTx(tx, stateHash, now);
      if (!consumed) {
        return { kind: "invalid_state" as const };
      }
      return { kind: "ok" as const };
    });

    if (preCheck.kind === "already_completed") {
      return fail("conflict", "M1_SETUP_ALREADY_COMPLETED", "The GitHub App is already set up.");
    }
    if (preCheck.kind === "invalid_state") {
      return fail("denied", "M1_SETUP_TOKEN_INVALID", "Setup token missing or wrong.");
    }

    // Network call stays outside any DB transaction (BE-12).
    let converted: GitHubManifestConversionResult;
    try {
      converted = await this.manifestClient.exchangeCode(input.code);
    } catch (error) {
      if (error instanceof UnavailableError) throw error;
      throw new UnavailableError("github");
    }
    const rowId = randomUUID();

    const clientSecretEnc = this.crypto.encrypt(
      "github-app",
      { table: TABLE_NAME, column: "client_secret_enc", rowId },
      converted.clientSecret,
    );
    const webhookSecretEnc = this.crypto.encrypt(
      "github-app",
      { table: TABLE_NAME, column: "webhook_secret_enc", rowId },
      converted.webhookSecret,
    );
    const privateKeyEnc = this.crypto.encrypt(
      "github-app",
      { table: TABLE_NAME, column: "private_key_enc", rowId },
      converted.pem,
    );

    const inserted = await this.db.withTransaction((tx) =>
      this.repo.insertAppInTx(tx, {
        id: rowId,
        appId: converted.appId,
        appSlug: converted.slug,
        clientId: converted.clientId,
        clientSecretEnc,
        webhookSecretEnc,
        privateKeyEnc,
      }),
    );

    if (!inserted) {
      return fail("conflict", "M1_SETUP_ALREADY_COMPLETED", "The GitHub App is already set up.");
    }

    // ADR-016 rule 6.4: only the App ID is ever logged.
    this.logger.log({ appId: inserted.appId, msg: "GitHub App setup completed" });
    return ok({ appId: inserted.appId, appSlug: inserted.appSlug });
  }

  /**
   * Reads decrypted GitHub App credentials, applying `.env` overrides per ADR-016 rule 6.3.
   */
  async getCredentials(): Promise<DecryptedGitHubAppCredentials | undefined> {
    const row = await this.db.withTransaction((tx) => this.repo.findAppInTx(tx));
    const envAppId = this.config.get<number>("CHAINOPS_GITHUB_APP_ID");
    const envPem = this.config.get<string>("CHAINOPS_GITHUB_APP_PRIVATE_KEY");
    const envSlug = this.config.get<string>("CHAINOPS_GITHUB_APP_SLUG");
    const envClientId = this.config.get<string>("CHAINOPS_GITHUB_APP_CLIENT_ID");
    const envClientSecret = this.config.get<string>("CHAINOPS_GITHUB_APP_CLIENT_SECRET");
    const envWebhookSecret = this.config.get<string>("CHAINOPS_GITHUB_APP_WEBHOOK_SECRET");

    if (!row) {
      if (envAppId !== undefined && envPem) {
        return {
          appId: envAppId,
          appSlug: envSlug,
          clientId: envClientId,
          clientSecret: envClientSecret,
          webhookSecret: envWebhookSecret,
          privateKey: envPem,
        };
      }
      return undefined;
    }

    return {
      appId: envAppId ?? row.appId,
      appSlug: envSlug ?? row.appSlug,
      clientId: envClientId ?? row.clientId,
      clientSecret:
        envClientSecret ??
        this.crypto.decrypt(
          "github-app",
          { table: TABLE_NAME, column: "client_secret_enc", rowId: row.id },
          row.clientSecretEnc,
        ),
      webhookSecret:
        envWebhookSecret ??
        this.crypto.decrypt(
          "github-app",
          { table: TABLE_NAME, column: "webhook_secret_enc", rowId: row.id },
          row.webhookSecretEnc,
        ),
      privateKey:
        envPem ??
        this.crypto.decrypt(
          "github-app",
          { table: TABLE_NAME, column: "private_key_enc", rowId: row.id },
          row.privateKeyEnc,
        ),
    };
  }

  async getWebhookSecret(): Promise<string | undefined> {
    const override = this.config.get<string>("CHAINOPS_GITHUB_APP_WEBHOOK_SECRET");
    if (override) return override;
    const row = await this.db.withTransaction((tx) => this.repo.findAppInTx(tx));
    if (!row) return undefined;
    return this.crypto.decrypt(
      "github-app",
      { table: TABLE_NAME, column: "webhook_secret_enc", rowId: row.id },
      row.webhookSecretEnc,
    );
  }

  private hasEnvOverrideApp(): boolean {
    return (
      this.config.get<number>("CHAINOPS_GITHUB_APP_ID") !== undefined &&
      this.config.get<string>("CHAINOPS_GITHUB_APP_PRIVATE_KEY") !== undefined
    );
  }
}
