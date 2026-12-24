// Writes throwaway E2E files into .e2e/ (git-ignored): a certificate authority and server
// certificate for the fake GitHub, a GitHub App key and secrets, and the repository tarball.
// Run before starting the stack with compose.e2e.yaml: node infra/compose/e2e/setup.mjs
import { execFileSync } from "node:child_process";
import { generateKeyPairSync, randomBytes } from "node:crypto";
import { chmodSync, cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";

/* global console */

const root = join(import.meta.dirname, "..", "..", "..");
const out = join(root, ".e2e");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const openssl = (...args) => execFileSync("openssl", args, { cwd: out, stdio: "ignore" });
const rsa = ["-newkey", "rsa:2048", "-nodes"];
openssl(
  ...["req", "-x509", ...rsa, "-days", "7", "-subj", "/CN=ChainOps E2E CA"],
  ...["-addext", "basicConstraints=critical,CA:TRUE", "-keyout", "ca.key", "-out", "ca.crt"],
);
openssl(...["req", ...rsa, "-subj", "/CN=github.com", "-keyout", "server.key", "-out", "s.csr"]);
writeFileSync(
  join(out, "s.ext"),
  "subjectAltName=DNS:github.com,DNS:api.github.com,DNS:codeload.github.com\n" +
    "extendedKeyUsage=serverAuth\n",
);
openssl(
  ...["x509", "-req", "-in", "s.csr", "-CA", "ca.crt", "-CAkey", "ca.key", "-CAcreateserial"],
  ...["-days", "7", "-extfile", "s.ext", "-out", "server.crt"],
);
// The fake runs as another user than the one that wrote the key on a CI runner.
chmodSync(join(out, "server.key"), 0o644);

const github = { fullName: "e2e-owner/chainvault" };
writeFileSync(join(out, "github.json"), JSON.stringify(github));

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const appKey = privateKey.export({ type: "pkcs8", format: "pem" });
const secret = () => randomBytes(24).toString("hex");
const env = {
  CHAINOPS_GITHUB_APP_ID: "4200",
  CHAINOPS_GITHUB_APP_SLUG: "chainops-e2e",
  CHAINOPS_GITHUB_APP_PRIVATE_KEY: appKey,
  CHAINOPS_GITHUB_APP_WEBHOOK_SECRET: secret(),
  CHAINOPS_GITHUB_APP_CLIENT_ID: "e2e-client",
  CHAINOPS_GITHUB_APP_CLIENT_SECRET: secret(),
  CHAINOPS_RUNNER_IMAGE: process.env.E2E_RUNNER_IMAGE ?? "local/chainops-runner",
  CHAINOPS_RUNNER_IMAGE_DIGEST: process.env.E2E_RUNNER_IMAGE_DIGEST ?? "",
};
writeFileSync(
  join(out, "e2e.env"),
  Object.entries(env)
    .map(([name, value]) => `${name}="${value}"\n`)
    .join(""),
);

// The repository the fake serves: ChainVault without its known High finding, so the default
// policy lets the run go on to approval. GitHub puts everything under one top folder.
const work = mkdtempSync(join(tmpdir(), "e2e-source-"));
const source = join(work, "chainvault");
const fixture = join(root, "apps", "api", "test", "fixtures", "chainvault");
cpSync(fixture, source, {
  recursive: true,
  filter: (path) => !/\/(node_modules|artifacts|cache|variants)(\/|$)/.test(path),
});
cpSync(join(fixture, "variants", "fixed", "Escrow.sol"), join(source, "contracts", "Escrow.sol"));
execFileSync("tar", ["-czf", join(out, "source.tar.gz"), "-C", work, "chainvault"]);
rmSync(work, { recursive: true, force: true });
console.log("E2E files written to .e2e/");
