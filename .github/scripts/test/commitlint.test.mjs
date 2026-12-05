// Runs the repository's real commitlint config, as the commitlint CI job does.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

const root = new URL("../../../", import.meta.url);

function lint(message) {
  return spawnSync("pnpm", ["exec", "commitlint"], { cwd: root, input: message, encoding: "utf8" });
}

test("[T-P-003 commitlint] fails 'updated stuff'", () => {
  assert.notEqual(lint("updated stuff\n").status, 0);
});

test("[T-P-003 commitlint] passes a conventional commit with a Refs footer", () => {
  const result = lint("ci(platform): add pr checks\n\nRefs #80\n");
  assert.equal(result.status, 0, result.stdout + result.stderr);
});
