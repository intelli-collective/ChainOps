// Mints short-lived GitHub App installation access tokens (ADR-018 §4).
// Never stores or logs the App private key, JWT, or minted installation token.
import { Inject, Injectable, Optional } from "@nestjs/common";
import { createSign } from "node:crypto";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { GithubSetupService } from "./github-setup.service.js";

const GITHUB_TIMEOUT_MS = 5_000;
const REFRESH_BEFORE_EXPIRY_MS = 5 * 60 * 1000; // ADR-018 rule 4.2

export interface InstallationTokenResult {
  readonly token: string;
  readonly expiresAt: string;
}

/** Narrows a token to one repository with `contents: read` (ADR-015 rule 8.1). */
export interface CheckoutTokenScope {
  readonly repositoryId: bigint;
}

export interface GitHubAppTokenClient {
  createInstallationToken(
    appJwt: string,
    githubInstallationId: bigint,
    scope?: CheckoutTokenScope,
  ): Promise<InstallationTokenResult>;
  revokeInstallationToken(token: string): Promise<void>;
}

export const GITHUB_APP_TOKEN_CLIENT: unique symbol = Symbol.for(
  "chainops.m1.GITHUB_APP_TOKEN_CLIENT",
);

export function signAppJwt(
  appId: number,
  privateKeyPem: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): string {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      iat: nowSeconds - 60,
      exp: nowSeconds + 9 * 60,
      iss: String(appId),
    }),
  ).toString("base64url");
  const signingInput = `${header}.${payload}`;
  const signer = createSign("RSA-SHA256");
  signer.update(signingInput);
  signer.end();
  const signature = signer.sign(privateKeyPem).toString("base64url");
  return `${signingInput}.${signature}`;
}

@Injectable()
export class FetchGitHubAppTokenClient implements GitHubAppTokenClient {
  async createInstallationToken(
    appJwt: string,
    githubInstallationId: bigint,
    scope?: CheckoutTokenScope,
  ): Promise<InstallationTokenResult> {
    let response: Response;
    try {
      response = await fetch(
        `https://api.github.com/app/installations/${githubInstallationId}/access_tokens`,
        {
          method: "POST",
          headers: {
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${appJwt}`,
            "X-GitHub-Api-Version": "2022-11-28",
          },
          // ASSUMPTION: GitHub repository ids fit a JavaScript safe integer.
          ...(scope && {
            body: JSON.stringify({
              repository_ids: [Number(scope.repositoryId)],
              permissions: { contents: "read" },
            }),
          }),
          signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
        },
      );
    } catch {
      throw new UnavailableError("github");
    }
    if (!response.ok) throw new UnavailableError("github");
    const data = (await response.json()) as { token?: string; expires_at?: string };
    if (!data.token || !data.expires_at) throw new UnavailableError("github");
    return { token: data.token, expiresAt: data.expires_at };
  }

  async revokeInstallationToken(token: string): Promise<void> {
    let response: Response;
    try {
      response = await fetch("https://api.github.com/installation/token", {
        method: "DELETE",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`,
          "X-GitHub-Api-Version": "2022-11-28",
        },
        signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
      });
    } catch {
      throw new UnavailableError("github");
    }
    if (!response.ok) throw new UnavailableError("github");
  }
}

@Injectable()
export class InstallationTokenService {
  /** Process memory only, by installation; never stored (ADR-018 rule 4.2). */
  private readonly apiTokens = new Map<bigint, InstallationTokenResult>();

  constructor(
    private readonly setup: GithubSetupService,
    @Optional()
    @Inject(GITHUB_APP_TOKEN_CLIENT)
    private readonly tokenClient: GitHubAppTokenClient = new FetchGitHubAppTokenClient(),
  ) {}

  /**
   * A token for API reads (repository picker, status checks). It is shared and cached, so never use
   * it for checkout: those tokens are minted per run and never cached (ADR-018 rule 4.1).
   */
  async getApiToken(githubInstallationId: bigint): Promise<InstallationTokenResult> {
    const cached = this.apiTokens.get(githubInstallationId);
    if (cached && Date.parse(cached.expiresAt) - REFRESH_BEFORE_EXPIRY_MS > Date.now()) {
      return cached;
    }
    const minted = await this.mint(githubInstallationId);
    this.apiTokens.set(githubInstallationId, minted);
    return minted;
  }

  /** A new token for one run's checkout: never cached; revoke it after use (ADR-018 rule 4.1). */
  async mintCheckoutToken(
    githubInstallationId: bigint,
    repositoryId: bigint,
  ): Promise<InstallationTokenResult> {
    return this.mint(githubInstallationId, { repositoryId });
  }

  async revoke(token: string): Promise<void> {
    await this.tokenClient.revokeInstallationToken(token);
  }

  private async mint(
    githubInstallationId: bigint,
    scope?: CheckoutTokenScope,
  ): Promise<InstallationTokenResult> {
    const creds = await this.setup.getCredentials();
    if (!creds) {
      throw new UnavailableError("github");
    }
    const appJwt = signAppJwt(creds.appId, creds.privateKey);
    return this.tokenClient.createInstallationToken(appJwt, githubInstallationId, scope);
  }

  /** Call when GitHub refuses the token, so that the next read mints a new one. */
  forgetApiToken(githubInstallationId: bigint): void {
    this.apiTokens.delete(githubInstallationId);
  }
}
