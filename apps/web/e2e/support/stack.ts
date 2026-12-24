// Helpers for E2E tests on the Compose stack (T-P-018).
import { execFileSync } from "node:child_process";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const repoRoot = join(import.meta.dirname, "..", "..", "..", "..");

const e2eEnvFile = join(repoRoot, ".e2e", "e2e.env");

/** True when `.e2e/` exists, so the stack was started with the fake GitHub overlay. */
export const hasFakeGitHub = existsSync(e2eEnvFile);

/**
 * The same files and env file as `pnpm dev` (Local-Setup §4), plus the E2E overlay when it is set
 * up. Docker reads `COMPOSE_PROJECT_NAME`, so a second stack can run beside the everyday one.
 */
const compose = [
  "compose",
  "--env-file",
  ".env",
  ...(hasFakeGitHub ? ["--env-file", ".e2e/e2e.env"] : []),
  "-f",
  "infra/compose/compose.yaml",
  "-f",
  "infra/compose/compose.dev.yaml",
  ...(hasFakeGitHub ? ["-f", "infra/compose/compose.e2e.yaml"] : []),
];

function docker(args: string[]): void {
  execFileSync("docker", [...compose, ...args], {
    cwd: repoRoot,
    stdio: ["ignore", "inherit", "inherit"],
  });
}

function dockerOutput(args: string[]): string {
  return execFileSync("docker", [...compose, ...args], {
    cwd: repoRoot,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
}

/** Holds back queued work, so a test can see a run before the worker takes it. */
export function pauseWorker(): void {
  docker(["pause", "worker"]);
}

export function resumeWorker(): void {
  docker(["unpause", "worker"]);
}

/** Verification links the console e-mail transport has written so far (ADR-019 r7.1). */
export function verificationLinks(): string[] {
  const logs = dockerOutput(["logs", "--no-color", "worker"]);
  return logs.match(/http:\/\/localhost:3000\/verify-email\?token=[\w-]+/g) ?? [];
}

/** One JSON-RPC call to the Compose chain, from inside its network (port 8545 is unpublished). */
export function chainRpc(method: string, params: unknown[] = []): void {
  const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method, params });
  const script =
    `fetch("http://127.0.0.1:8545", { method: "POST", headers: { "content-type": ` +
    `"application/json" }, body: ${JSON.stringify(body)} }).then((r) => r.json())` +
    `.then((r) => { if (r.error) throw new Error(r.error.message); });`;
  dockerOutput(["exec", "-T", "hardhat-node", "node", "-e", script]);
}

/** A push webhook signed with the throwaway secret; send it twice to test redelivery. */
export function signedPush(installationId: number, pusherEmail: string) {
  const secret = /CHAINOPS_GITHUB_APP_WEBHOOK_SECRET="([^"]+)"/.exec(
    readFileSync(e2eEnvFile, "utf8"),
  )?.[1];
  if (!secret)
    throw new Error("The E2E webhook secret is missing: run infra/compose/e2e/setup.mjs");
  const commitSha = randomBytes(20).toString("hex");
  const body = JSON.stringify({
    installation: { id: installationId },
    // The fake GitHub gives the one repository the same ID as the installation.
    repository: { id: installationId },
    ref: "refs/heads/main",
    after: commitSha,
    pusher: { name: "e2e-developer", email: pusherEmail },
  });
  const headers = {
    "content-type": "application/json",
    "x-github-event": "push",
    "x-github-delivery": randomUUID(),
    "x-hub-signature-256": `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`,
  };
  return { commitSha, body, headers };
}

/**
 * Resets the local chain 31337 to its genesis state (TST-12): call it in `beforeAll`.
 * Hardhat 3.24 answers `hardhat_reset` with "Method hardhat_reset is not supported", so the
 * in-memory node is restarted instead, then awaited until its healthcheck sees chain 31337.
 * Port 8545 stays unpublished (ADR-011 rule 17).
 */
export function resetChain(): void {
  docker(["restart", "hardhat-node"]);
  docker(["up", "--detach", "--no-build", "--wait", "hardhat-node"]);
}
