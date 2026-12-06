// Mints short-lived GitHub App installation access tokens (ADR-018 §4).
// Never stores or logs the App private key, JWT, or minted installation token.
import { Inject, Injectable, Optional } from "@nestjs/common";
import { createSign } from "node:crypto";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { GithubSetupService } from "./github-setup.service.js";

export interface InstallationTokenResult {
  readonly token: string;
  readonly expiresAt: string;
}

export interface GitHubAppTokenClient {
  createInstallationToken(
    appJwt: string,
    githubInstallationId: bigint,
  ): Promise<InstallationTokenResult>;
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
}

@Injectable()
export class InstallationTokenService {
  constructor(
    private readonly setup: GithubSetupService,
    @Optional()
    @Inject(GITHUB_APP_TOKEN_CLIENT)
    private readonly tokenClient: GitHubAppTokenClient = new FetchGitHubAppTokenClient(),
  ) {}

  async mintToken(githubInstallationId: bigint): Promise<InstallationTokenResult> {
    const creds = await this.setup.getCredentials();
    if (!creds) {
      throw new UnavailableError("github");
    }
    const appJwt = signAppJwt(creds.appId, creds.privateKey);
    return this.tokenClient.createInstallationToken(appJwt, githubInstallationId);
  }
}
