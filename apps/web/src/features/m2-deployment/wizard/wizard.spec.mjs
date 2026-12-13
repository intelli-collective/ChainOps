import { test } from "node:test";
import assert from "node:assert/strict";
import {
  artifactRowState,
  environmentRowState,
  formatEnvironmentBalance,
  isEligibilityCandidate,
  parseRunsPage,
  runRowState,
} from "./wizard.ts";

const makeRun = (over = {}) => ({
  runId: "r1",
  projectId: "p1",
  runNumber: 128,
  status: "finished",
  outcome: "passed",
  branch: "main",
  commitSha: "a3f9c2e111111111111111111111111111111111",
  createdAt: "2026-10-26T14:28:00.000Z",
  ...over,
});

const makeElig = (over = {}) => ({
  runId: "r1",
  approvalStatus: "approved",
  approvalSource: "human",
  approvedAt: "2026-10-26T14:28:00.000Z",
  policyDecision: "allowed",
  policyVersion: 3,
  targets: {
    local_hardhat: { allowed: true, denialReasons: [] },
    sepolia: { allowed: true, denialReasons: [] },
  },
  ...over,
});

test("[AC-209] isEligibilityCandidate selects only finished passed runs on main while keeping nextCursor in parseRunsPage", () => {
  const runs = [
    makeRun({ runId: "ok" }),
    makeRun({ runId: "feat", branch: "feat/x" }),
    makeRun({ runId: "fail", outcome: "test_failed" }),
    makeRun({ runId: "running", status: "running", outcome: null }),
  ];
  assert.deepEqual(
    runs.filter(isEligibilityCandidate).map((r) => r.runId),
    ["ok"],
  );
  const page = parseRunsPage({ items: runs, nextCursor: "cursor-120" });
  assert.equal(page.nextCursor, "cursor-120");
  assert.equal(page.items.length, 4);
});

test("[AC-M4.5.F03-02] runRowState allows approved runs and disables rejected, non-main, failed, or unfinished runs with reason", () => {
  assert.deepEqual(runRowState(makeRun(), makeElig()), { selectable: true, reason: null });

  const rejected = runRowState(
    makeRun(),
    makeElig({
      approvalStatus: "rejected",
      targets: {
        local_hardhat: {
          allowed: false,
          denialReasons: [{ code: "APPROVAL_REJECTED", message: "Rejected" }],
        },
        sepolia: {
          allowed: false,
          denialReasons: [{ code: "APPROVAL_REJECTED", message: "Rejected" }],
        },
      },
    }),
  );
  assert.equal(rejected.selectable, false);
  assert.match(rejected.reason ?? "", /APPROVAL_REJECTED/);

  const nonMain = runRowState(makeRun({ branch: "feat/x" }), undefined);
  assert.equal(nonMain.selectable, false);
  assert.equal(nonMain.reason, "Not a release branch (NOT_RELEASE_BRANCH)");

  const unfinished = runRowState(makeRun({ status: "running", outcome: null }), undefined);
  assert.equal(unfinished.selectable, false);
  assert.equal(unfinished.reason, "Run not finished");

  const failed = runRowState(makeRun({ outcome: "test_failed" }), undefined);
  assert.equal(failed.selectable, false);
  assert.equal(failed.reason, "Run not passed");
});

test("[AC-M4.5.F03-06] artifactRowState disables test_only contracts", () => {
  assert.equal(artifactRowState({ kind: "deployable" }).selectable, true);
  const testOnly = artifactRowState({ kind: "test_only" });
  assert.equal(testOnly.selectable, false);
  assert.equal(testOnly.reason, "Test only");
});

test("[AC-M4.5.F03-03] environmentRowState disables Sepolia with Needs human approval for System-approved run", () => {
  const systemElig = makeElig({
    approvalSource: "system",
    targets: {
      local_hardhat: { allowed: true, denialReasons: [] },
      sepolia: {
        allowed: false,
        denialReasons: [
          { code: "AUTO_APPROVAL_LOCAL_ONLY", message: "System approval is Local only" },
        ],
      },
    },
  });

  const localState = environmentRowState(
    { network: "local_hardhat", connectionStatus: "reachable", walletAddress: "0x1234" },
    systemElig,
  );
  assert.equal(localState.selectable, true);

  const sepoliaState = environmentRowState(
    { network: "sepolia", connectionStatus: "reachable", walletAddress: "0x1234" },
    systemElig,
  );
  assert.equal(sepoliaState.selectable, false);
  assert.match(sepoliaState.reason ?? "", /Needs human approval.*AUTO_APPROVAL_LOCAL_ONLY/);
});

test("[AC-209] formatEnvironmentBalance formats wei strings and unavailable balances", () => {
  assert.equal(formatEnvironmentBalance("10000000000000000000", "local_hardhat"), "10 ETH (test)");
  assert.equal(formatEnvironmentBalance("420000000000000000", "sepolia"), "0.42 SepoliaETH");
  assert.equal(formatEnvironmentBalance(null, "sepolia"), "Unavailable");
});
