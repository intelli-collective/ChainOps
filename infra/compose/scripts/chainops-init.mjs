// pnpm chainops:init — first-run setup (Local-Setup §2 step 3, Configuration-List §11).
// Copies .env.example to .env and fills the per-install secrets with Node crypto.
// Never overwrites an existing .env and prints variable names only, never values (CFG-03).
import console from "node:console";
import { randomBytes, randomUUID } from "node:crypto";
import { chmodSync, constants, copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";

const root = join(import.meta.dirname, "..", "..", "..");
const examplePath = join(root, ".env.example");
const envPath = join(root, ".env");

// Hex keeps the passwords safe inside the postgresql:// URLs without escaping.
const password = () => randomBytes(24).toString("hex");
const appPassword = password();
const migratorPassword = password();

const generated = {
  CHAINOPS_INSTALL_ID: randomUUID(),
  CHAINOPS_DATA_KEY: randomBytes(32).toString("base64"),
  CHAINOPS_WALLET_KEY: randomBytes(32).toString("base64"),
  CHAINOPS_SETUP_TOKEN: randomBytes(32).toString("base64url"),
  POSTGRES_PASSWORD: password(),
  CHAINOPS_DB_APP_PASSWORD: appPassword,
  CHAINOPS_DB_MIGRATOR_PASSWORD: migratorPassword,
};
const placeholders = {
  "<DB_APP_PASSWORD>": appPassword,
  "<DB_MIGRATOR_PASSWORD>": migratorPassword,
};
const fixed = { CHAINOPS_INSTALL_PROFILE: "local", DB_PROFILE: "standard" };
const fromPlaceholders = new Set(["DATABASE_URL", "DATABASE_MIGRATOR_URL"]);

try {
  // COPYFILE_EXCL: fail instead of replacing secrets that already protect stored data.
  copyFileSync(examplePath, envPath, constants.COPYFILE_EXCL);
  chmodSync(envPath, 0o600);
} catch (error) {
  if (error.code === "EEXIST") {
    console.error(".env already exists; nothing changed. Delete it first to start a new install.");
    process.exit(1);
  }
  throw error;
}

const filled = new Set();
const lines = readFileSync(envPath, "utf8")
  .split("\n")
  .map((line) => {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line);
    if (!match) return line;
    const [, name, value] = match;
    if (name in generated || name in fixed) {
      filled.add(name);
      return `${name}=${generated[name] ?? fixed[name]}`;
    }
    if (fromPlaceholders.has(name)) {
      filled.add(name);
      let url = value;
      for (const [placeholder, secret] of Object.entries(placeholders)) {
        url = url.replaceAll(placeholder, secret);
      }
      return `${name}=${url}`;
    }
    return line;
  });

const expected = [...Object.keys(generated), ...Object.keys(fixed), ...fromPlaceholders];
const missing = expected.filter((name) => !filled.has(name));
writeFileSync(envPath, lines.join("\n"));

console.log(`Created .env (mode 600). Generated: ${Object.keys(generated).join(", ")}.`);
if (missing.length > 0) {
  console.error(`.env.example has no line for: ${missing.join(", ")}. Add them by hand.`);
  process.exit(1);
}
console.log("Next: pnpm dev");
