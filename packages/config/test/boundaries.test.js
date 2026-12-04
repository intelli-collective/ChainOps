import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath, URL } from "node:url";
import { ESLint } from "eslint";
import tseslint from "typescript-eslint";
import { boundariesConfig } from "../eslint.boundaries.js";

const root = fileURLToPath(new URL("./fixtures", import.meta.url));
const eslint = new ESLint({
  cwd: root,
  overrideConfigFile: true,
  overrideConfig: [
    {
      files: ["**/*.{ts,tsx}"],
      languageOptions: {
        parser: tseslint.parser,
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
    },
    ...boundariesConfig(root),
  ],
});

async function rulesFor(file) {
  const [result] = await eslint.lintFiles([file]);
  return result.messages.map((message) => message.ruleId);
}

const modules = "apps/api/src/modules";

const allowed = [
  `${modules}/m2-deployment/application/allowed-public.ts`,
  `${modules}/m2-deployment/application/allowed-own.ts`,
  `${modules}/m4-governance/public/facade.ts`,
  `${modules}/m1-pipeline/application/signer-wiring.ts`,
  `${modules}/m2-deployment/jobs/submit-deployment.handler.ts`,
];

const rejected = [
  [`${modules}/m2-deployment/application/forbidden-table.ts`, "boundaries/dependencies"],
  [`${modules}/m2-deployment/application/forbidden-signer.ts`, "boundaries/dependencies"],
  [`${modules}/m2-deployment/application/forbidden-signer-package.ts`, "no-restricted-imports"],
  [`${modules}/m2-deployment/application/forbidden-signer-dynamic.ts`, "no-restricted-syntax"],
  [`${modules}/m2-deployment/application/forbidden-signer-template.ts`, "no-restricted-syntax"],
  ["apps/web/src/lib/forbidden-api.ts", "boundaries/dependencies"],
  ["apps/web/src/lib/forbidden-html.tsx", "no-restricted-syntax"],
  ["packages/contracts/src/forbidden-app.ts", "boundaries/dependencies"],
];

for (const file of allowed) {
  test(`allows ${file}`, async () => {
    assert.deepEqual(await rulesFor(file), []);
  });
}

for (const [file, rule] of rejected) {
  test(`rejects ${file}`, async () => {
    assert.deepEqual(await rulesFor(file), [rule]);
  });
}
