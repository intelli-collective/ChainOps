import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath, URL } from "node:url";
import { checkStandIns, readAllowList, readSources } from "../stand-in-guard.mjs";

const file = (text, path = "apps/api/src/modules/m5-platform/public/x.facade.ts") => ({
  path,
  text,
});
const stub = file(
  'const x = notReady<m5.MembershipCommands>("MembershipCommands", [\n  "go",\n]);',
);
const allowed = [{ stub: "M5 MembershipCommands.go", ticket: 151 }];

test("[#281] accepts a stub on the allow-list", () => {
  assert.deepEqual(checkStandIns([stub], allowed), []);
});

test("[#281] rejects a stubbed method that is not on the allow-list", () => {
  assert.match(checkStandIns([stub], [])[0], /M5 MembershipCommands\.go is not on the allow-list/);
});

test("[#281] rejects a hand-written stub message that is not on the allow-list", () => {
  const source = file(
    'super("X", "TEMP-STAND-IN: M4 PolicyService.save is not implemented yet");',
    "apps/api/src/modules/m4-governance/application/policy.service.ts",
  );
  assert.match(checkStandIns([source], [])[0], /M4 PolicyService\.save is not on the allow-list/);
});

test("[#281] rejects an allow-list entry whose stub is gone", () => {
  assert.match(checkStandIns([], allowed)[0], /remove it from the allow-list/);
});

test("[#281] rejects a stub it cannot read", () => {
  assert.match(checkStandIns([file('notReady<T>("A", methods);')], [])[0], /cannot be read/);
  assert.match(checkStandIns([file('throw new Error("TEMP-STAND-IN");')], [])[0], /cannot be read/);
});

test("[#281] ignores comments", () => {
  const source = file("// TEMP-STAND-IN: M1 A.b\n/**\n * `notReady(x)` TEMP-STAND-IN\n */\n");
  assert.deepEqual(checkStandIns([source], []), []);
});

test("[#281] the repository matches its allow-list", () => {
  const root = fileURLToPath(new URL("../../../", import.meta.url));
  assert.deepEqual(checkStandIns(readSources(root), readAllowList(root)), []);
});
