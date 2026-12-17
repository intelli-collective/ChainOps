// pnpm chainops:init:local — writes .env.local-dev for running api, worker and web on the host.
// Copies .env (made by `pnpm chainops:init`) and swaps the Docker hostnames for localhost.
// Never overwrites an existing .env.local-dev and prints variable names only (CFG-03).
import console from "node:console";
import {
  chmodSync,
  constants,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import process from "node:process";

const root = join(import.meta.dirname, "..", "..", "..");
const envPath = join(root, ".env");
const localPath = join(root, ".env.local-dev");
// The api refuses deployer keys (ADR-016, CFG-04), so it gets its own copy without them.
const apiPath = join(root, ".env.local-api");
const workerOnly = /^CHAINOPS_WALLET_KEY(_PREVIOUS)?=/;
const storageDir = join(root, ".local", "storage");
// Same variable compose.local.yaml reads for the published Postgres port.
const dbPort = process.env.CHAINOPS_POSTGRES_PORT ?? "5432";

const fixed = {
  NODE_ENV: "development",
  CHAINOPS_API_INTERNAL_URL: "http://localhost:3001",
  CHAINOPS_WORKER_INTERNAL_URL: "http://localhost:3002",
  CHAINOPS_LOCAL_RPC_URL: "http://localhost:8545",
  CHAINOPS_RUN_DOCKER_HOST: "tcp://localhost:2375",
  CHAINOPS_STORAGE_DIR: storageDir,
  CHAINOPS_POSTGRES_PORT: dbPort,
};
const urls = new Set(["DATABASE_URL", "DATABASE_MIGRATOR_URL"]);

try {
  copyFileSync(envPath, localPath, constants.COPYFILE_EXCL);
  chmodSync(localPath, 0o600);
} catch (error) {
  if (error.code === "ENOENT") {
    console.error(".env not found. Run `pnpm chainops:init` first.");
    process.exit(1);
  }
  if (error.code === "EEXIST" || existsSync(apiPath)) {
    console.error(".env.local-dev already exists; nothing changed. Delete it to regenerate.");
    process.exit(1);
  }
  throw error;
}

const seen = new Set();
const lines = readFileSync(localPath, "utf8")
  .split("\n")
  .map((line) => {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line);
    if (!match) return line;
    const [, name, value] = match;
    if (name in fixed) {
      seen.add(name);
      return `${name}=${fixed[name]}`;
    }
    if (urls.has(name)) {
      seen.add(name);
      return `${name}=${value.replace(/@postgres:5432\b/, `@localhost:${dbPort}`)}`;
    }
    return line;
  });
// Variables .env.example does not list yet are appended.
for (const [name, value] of Object.entries(fixed)) {
  if (!seen.has(name)) lines.push(`${name}=${value}`);
}
writeFileSync(localPath, lines.join("\n"));
writeFileSync(apiPath, lines.filter((line) => !workerOnly.test(line)).join("\n"), { mode: 0o600 });
mkdirSync(storageDir, { recursive: true });

console.log(
  `Created .env.local-dev (worker, migrate) and .env.local-api (mode 600). Host values set: ${Object.keys(fixed).join(", ")}.`,
);
console.log("Next: pnpm dev:infra && pnpm dev:packages && pnpm dev:migrate");
