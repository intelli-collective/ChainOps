// Helpers for E2E tests on the Compose stack (T-P-018).
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const repoRoot = join(import.meta.dirname, "..", "..", "..", "..");

/** The same files and env file as `pnpm dev` (Local-Setup §4). */
const compose = [
  "compose",
  "--env-file",
  ".env",
  "-f",
  "infra/compose/compose.yaml",
  "-f",
  "infra/compose/compose.dev.yaml",
];

function docker(args: string[]): void {
  execFileSync("docker", [...compose, ...args], {
    cwd: repoRoot,
    stdio: ["ignore", "inherit", "inherit"],
  });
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
