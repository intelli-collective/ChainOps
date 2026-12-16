import { test } from "node:test";
import assert from "node:assert/strict";
import {
  UnreadableRegistryError,
  formatUtcTimestamp,
  networkLabel,
  parseRegistryEntryDetail,
  parseRegistryList,
  shortHex,
} from "./registry.ts";

const item = {
  id: "019ae000-0000-7000-8000-000000000a01",
  projectId: "019ae000-0000-7000-8000-000000000301",
  deploymentId: "019ae000-0000-7000-8000-000000000e01",
  runId: "019ae000-0000-7000-8000-000000000701",
  artifactId: "019ae000-0000-7000-8000-000000000801",
  environmentId: "019ae000-0000-7000-8000-000000000f01",
  network: "sepolia",
  chainId: "11155111",
  contractName: "Escrow",
  version: 1,
  address: "0x3f2a000000000000000000000000000000009c1d",
  status: "active",
  registeredAt: "2026-10-26T14:32:00.000Z",
  linkedRelease: { runNumber: 128, commitSha: "a3f9c2e111111111111111111111111111111111" },
};

test("[AC-#244] parses registry list and detail and rejects malformed responses", () => {
  const list = parseRegistryList({ items: [item] });
  assert.equal(list.length, 1);
  assert.equal(list[0].contractName, "Escrow");

  const detail = parseRegistryEntryDetail({
    ...item,
    txHash: `0x${"1".repeat(64)}`,
    deployBlockNumber: "7842311",
    deployBlockHash: `0x${"b".repeat(64)}`,
    supersededByEntryId: null,
    supersededAt: null,
    resetDetectedAt: null,
    abi: null,
    compilerVersion: null,
  });
  assert.equal(detail.abi, null);
  assert.equal(detail.deployBlockNumber, "7842311");

  assert.throws(() => parseRegistryList({ items: "bad" }), UnreadableRegistryError);
  assert.throws(() => parseRegistryEntryDetail({ ...item }), UnreadableRegistryError);
});

test("[AC-#244] formats network label, short hex, and UTC timestamp", () => {
  assert.equal(networkLabel("sepolia"), "Sepolia");
  assert.equal(networkLabel("local_hardhat"), "Local Hardhat");
  assert.equal(shortHex(item.address), "0x3f2a...9c1d");
  assert.equal(formatUtcTimestamp("2026-10-26T14:32:00.000Z"), "Oct 26, 2026 · 14:32 UTC");
});
