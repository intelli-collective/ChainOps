import assert from "node:assert/strict";
import test from "node:test";
import { RUN_OUTCOME_VALUES } from "@chainops/contracts";
import {
  parseRunsPage,
  parseRunDetail,
  isRunTerminal,
  formatRunDuration,
  outcomeReasonLabel,
} from "./runs.ts";
import { run } from "./test-stubs.mjs";

test("[AC-M1.4.F02] [C-05] accepts every run outcome and rejects unreadable API data", () => {
  for (const outcome of RUN_OUTCOME_VALUES) {
    const item = run({
      status: "finished",
      outcome,
      finishedAt: "2026-12-12T10:00:05.000Z",
      durationMs: 5000,
    });
    assert.equal(parseRunsPage({ items: [item], nextCursor: null }).items[0].outcome, outcome);
    assert.equal(parseRunDetail(item).outcome, outcome);
    assert.ok(isRunTerminal(item));
  }
  for (const status of ["queued", "running"]) assert.equal(isRunTerminal(run({ status })), false);
  assert.equal(isRunTerminal(run({ status: "running", outcome: "test_failed" })), false);
  for (const changes of [
    { outcome: "unknown" },
    { runNumber: 0 },
    { createdAt: "invalid" },
    { durationMs: -1 },
    { outcomeReason: 7 },
    { stages: [{ name: "shell", status: "running" }] },
  ]) {
    assert.throws(() => parseRunDetail(run(changes)), /Unreadable/);
  }
  assert.throws(() => parseRunsPage({ items: null, nextCursor: null }), /Unreadable/);
});
test("[AC-M1.4.F02] [C-05] duration preserves missing values and formats actual execution time", () => {
  assert.equal(formatRunDuration(null), "\u2014");
  assert.equal(formatRunDuration(0), "0s");
  assert.equal(formatRunDuration(65000), "1m 5s");
});
test("[AC-M1.7.F02] [#240] a reason code gets a label and a stage summary is kept", () => {
  assert.equal(outcomeReasonLabel("worker_interrupted"), "Worker interrupted");
  assert.equal(outcomeReasonLabel("Checkout failed"), "Checkout failed");
});
