import assert from "node:assert/strict";
import { test } from "node:test";
import { checkJournal } from "../migration-journal.mjs";

const entry = (idx, when, tag) => ({ idx, version: "7", when, tag, breakpoints: true });

const base = [entry(0, 1000, "0000_platform_base"), entry(1, 2000, "0001_m4_add_run_approvals")];

test("[T-P-014 migrations-check] accepts an unchanged main", () => {
  assert.deepEqual(checkJournal(base, base), []);
});

test("[T-P-014 migrations-check] accepts a migration regenerated on the latest main", () => {
  assert.deepEqual(checkJournal(base, [...base, entry(2, 3000, "0002_m2_add_deployments")]), []);
});

test("[T-P-014 migrations-check] accepts the first journal (main has none)", () => {
  assert.deepEqual(checkJournal([], [entry(0, 1000, "0000_platform_base")]), []);
});

// SP-06 step 6: generated before main's newer migration, renumbered by hand after the rebase.
// drizzle-kit check, "no schema changes" and a fresh migrate all pass on this history.
test("[T-P-014 migrations-check] rejects the SP-06 stale migration", () => {
  const stale = [...base, entry(2, 1500, "0002_m2_add_deployments")];
  assert.deepEqual(checkJournal(base, stale), [
    "0002_m2_add_deployments is not newer than 0001_m4_add_run_approvals: delete it and regenerate it on the latest main (DB-31)",
  ]);
});

test("[T-P-014 migrations-check] rejects a branch not rebased on main", () => {
  const notRebased = [base[0], entry(1, 2500, "0001_m2_add_deployments")];
  assert.equal(checkJournal(base, notRebased).length, 1);
  assert.match(checkJournal(base, notRebased)[0], /0001_m4_add_run_approvals from main/);
});

test("[T-P-014 migrations-check] rejects an edited or removed main entry", () => {
  assert.equal(checkJournal(base, [base[0], { ...base[1], when: 2001 }]).length, 1);
  assert.equal(checkJournal(base, [base[0]]).length, 1);
});
