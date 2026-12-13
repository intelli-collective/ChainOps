// Unit tests for what the run Artifacts tab reads and shows (M1.5.F01, F-03a).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  compiledFileName,
  countLabel,
  formatGenerated,
  kindLabels,
  parseRunArtifacts,
  shortSha256,
} from "./artifacts.ts";

const SHA = "3f2a9c1d04b7e5a68c2f1d09b4a7e3c5d8f6a1b20c9e4d7f3a6b5c8e91a2c7d4";
const row = (overrides = {}) => ({
  artifactId: "a1",
  runId: "r1",
  contractName: "Escrow",
  sourcePath: "contracts/Escrow.sol",
  kind: "deployable",
  sha256: SHA,
  sizeBytes: 120,
  compilerVersion: "0.8.28",
  createdAt: "2026-10-26T14:12:00.000Z",
  integrity: "verified",
  ...overrides,
});

test("[AC-M1.5.F01-01] a readable response is accepted as it is", () => {
  const body = { runNumber: 128, items: [row(), row({ artifactId: "a2", kind: "test_only" })] };
  assert.deepEqual(parseRunArtifacts(body), body);
});

test("[AC-M1.5.F01-01] an unreadable response is refused, so no half table is shown", () => {
  for (const bad of [
    null,
    { runNumber: 1 },
    { runNumber: 1, items: [row({ sha256: "not-a-hash" })] },
    { runNumber: 1, items: [row({ kind: "released" })] },
    { runNumber: 1, items: [row({ integrity: "unknown" })] },
    { runNumber: 1, items: [row({ createdAt: "yesterday" })] },
    { runNumber: 1.5, items: [] },
  ]) {
    assert.throws(() => parseRunArtifacts(bad), /Unreadable artifacts response/);
  }
});

test("[AC-M1.5.F01-04] Test only and Deployable have their own labels", () => {
  assert.deepEqual(kindLabels, { deployable: "Deployable", test_only: "Test only" });
});

test("a SHA-256 is shortened for the table and kept whole elsewhere", () => {
  assert.equal(shortSha256(SHA), `${SHA.slice(0, 12)}…${SHA.slice(-6)}`);
  assert.equal(shortSha256("abc"), "abc");
});

test("the file column, date and count follow the frame", () => {
  assert.equal(compiledFileName("Escrow"), "Escrow.json");
  assert.equal(formatGenerated("2026-10-26T23:59:00.000Z"), "Oct 26");
  assert.equal(countLabel(2), "2 contract artifacts");
  assert.equal(countLabel(1), "1 contract artifact");
  assert.equal(countLabel(0), "0 contract artifacts");
});
