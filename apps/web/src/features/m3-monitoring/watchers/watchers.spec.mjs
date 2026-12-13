import assert from "node:assert/strict";
import { test } from "node:test";
import { filterWatchers, healthSummary, networkName } from "./watchers.ts";
import { watcher } from "./test-stubs.mjs";
test("[AC-M3.1.F04-01] connection summary never calls paused, starting or disconnected watchers connected", () => {
  assert.equal(healthSummary([]), "No watchers");
  assert.equal(healthSummary([watcher()]), "Connected");
  for (const state of ["paused", "starting", "disconnected", "error"])
    assert.notEqual(healthSummary([watcher({ state })]), "Connected");
  assert.equal(healthSummary([watcher(), watcher({ state: "disconnected" })]), "Disconnected");
});
test("[AC-M3.1.F04-01] filters compose search, exact state and network", () => {
  const rows = [
    watcher(),
    watcher({ id: "second", contractName: "Token", state: "lagging", chainId: "11155111" }),
  ];
  assert.equal(filterWatchers(rows, "escrow", "active", "31337").length, 1);
  assert.equal(filterWatchers(rows, "Token", "active", "all").length, 0);
  assert.equal(filterWatchers(rows, "", "lagging", "11155111")[0].contractName, "Token");
  assert.equal(networkName("31337"), "Local Hardhat");
  assert.equal(networkName("999"), "Chain 999");
});
