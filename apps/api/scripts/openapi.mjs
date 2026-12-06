// Writes apps/api/openapi.json from the built api (ADR-007 rule 15). Run `pnpm openapi:generate`
// from the repository root: it builds the api first. No database or network is used.
import console from "node:console";
import { writeFileSync } from "node:fs";
import process from "node:process";
import { URL, fileURLToPath } from "node:url";

// Placeholders for the api config schema, the same fixed values as vitest.config.ts (TST-07).
// The document only needs the controllers; nothing connects with them.
const placeholders = {
  CHAINOPS_INSTALL_ID: "00000000-0000-4000-8000-000000000000",
  CHAINOPS_DATA_KEY: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
  DATABASE_URL: "postgresql://chainops_app:placeholder@127.0.0.1:5432/chainops",
  LOG_LEVEL: "error",
  CHAINOPS_LOG_FORMAT: "json",
};
for (const [name, value] of Object.entries(placeholders)) process.env[name] = value;

const { createApi } = await import("../dist/main.js");
const { buildOpenApiDocument, serializeOpenApiDocument } =
  await import("../dist/platform/openapi/openapi.document.js");

const app = await createApi();
try {
  const target = fileURLToPath(new URL("../openapi.json", import.meta.url));
  writeFileSync(target, serializeOpenApiDocument(buildOpenApiDocument(app)));
  console.log("apps/api/openapi.json written");
} finally {
  await app.close();
}
