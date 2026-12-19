import assert from "node:assert/strict";
import { test } from "node:test";
import { headline, locationLabel, otherCounts, scanView, totalFindings } from "./findings.ts";

const counts = { high: 0, medium: 0, low: 2, informational: 1, optimization: 0 };
const scan = (overrides) => ({
  scanId: "s",
  runId: "r",
  status: "succeeded",
  failureReason: null,
  findingCounts: counts,
  slitherVersion: "0.11.6",
  finishedAt: "2026-12-18T10:00:00.000Z",
  ...overrides,
});

test("[AC-M4.1.F02-02] headline shows High, Medium and Low; the other severities follow", () => {
  assert.deepEqual(headline(counts), ["0 High", "0 Medium", "2 Low"]);
  assert.deepEqual(otherCounts(counts), ["1 Informational", "0 Optimization"]);
  assert.equal(totalFindings(counts), 3);
});

test("[AC-M4.1.F02-02] a missing scan, a running scan and a failed scan are never clean", () => {
  assert.deepEqual(scanView(null), { kind: "not-started" });
  assert.deepEqual(
    scanView(scan({ status: "running", findingCounts: { ...counts, low: 0, informational: 0 } })),
    {
      kind: "running",
    },
  );
  const failed = scanView(
    scan({
      status: "failed",
      failureReason: "timeout",
      findingCounts: { ...counts, low: 0, informational: 0 },
    }),
  );
  assert.equal(failed.kind, "failed");
  assert.match(failed.reason, /ran out of time/);
});

test("[AC-M4.1.F02-02] a succeeded scan is clean only when every severity is zero", () => {
  assert.deepEqual(
    scanView(
      scan({ findingCounts: { high: 0, medium: 0, low: 0, informational: 0, optimization: 0 } }),
    ),
    {
      kind: "clean",
    },
  );
  assert.deepEqual(scanView(scan({})), { kind: "findings", total: 3 });
  assert.equal(
    scanView(
      scan({ findingCounts: { high: 0, medium: 0, low: 0, informational: 0, optimization: 1 } }),
    ).kind,
    "findings",
  );
});

test("locationLabel uses the file name and line, or nothing without a file", () => {
  assert.equal(locationLabel({ file: "contracts/Escrow.sol", line: 42 }), "Escrow.sol:42");
  assert.equal(locationLabel({ file: "contracts/Escrow.sol", line: null }), "Escrow.sol");
  assert.equal(locationLabel({ file: null, line: null }), null);
});
