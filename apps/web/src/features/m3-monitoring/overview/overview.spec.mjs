import assert from "node:assert/strict";
import { test } from "node:test";
import {
  hourLabel,
  lastSeenLabel,
  networkName,
  shortAddress,
  throughputAxisTicks,
  throughputMax,
  throughputSeries,
  throughputTotal,
  watcherHealthSummary,
} from "./overview.ts";

test("[#276] healthy-watchers sublabel reports the no-watchers, all-healthy and mixed-issue cases", () => {
  assert.equal(
    watcherHealthSummary({ healthy: 0, total: 0, lagging: 0, disconnected: 0, errors: 0 }),
    "No watchers configured",
  );
  assert.equal(
    watcherHealthSummary({ healthy: 3, total: 3, lagging: 0, disconnected: 0, errors: 0 }),
    "All watchers healthy",
  );
  assert.equal(
    watcherHealthSummary({ healthy: 1, total: 4, lagging: 1, disconnected: 1, errors: 1 }),
    "1 lagging · 1 disconnected · 1 needs attention",
  );
});

test("[R276-01] paused or starting watchers are never folded into All watchers healthy", () => {
  assert.equal(
    watcherHealthSummary({ healthy: 1, total: 3, lagging: 0, disconnected: 0, errors: 0 }),
    "2 paused or starting",
  );
  assert.equal(
    watcherHealthSummary({ healthy: 1, total: 3, lagging: 1, disconnected: 0, errors: 0 }),
    "1 lagging · 1 paused or starting",
  );
});

test("[#276] throughput helpers derive stable series order, the grand total and the tallest bucket", () => {
  const buckets = [
    { hour: "2026-12-23T10:00:00.000Z", series: { Released: 2 } },
    { hour: "2026-12-23T11:00:00.000Z", series: { Deposited: 5, Released: 1 } },
    { hour: "2026-12-23T12:00:00.000Z", series: {} },
  ];
  assert.deepEqual(throughputSeries(buckets), ["Released", "Deposited"]);
  assert.equal(throughputTotal(buckets), 8);
  assert.equal(throughputMax(buckets), 5);
  assert.equal(throughputTotal([]), 0);
  assert.equal(throughputMax([]), 0);
});

test("[#574] axis ticks scale from 0 to the bucket max, top to bottom, and collapse to a single 0 when empty", () => {
  assert.deepEqual(throughputAxisTicks(0), [0]);
  assert.deepEqual(throughputAxisTicks(9), [9, 6, 3, 0]);
  assert.deepEqual(throughputAxisTicks(11), [11, 7, 4, 0]);
});

test("[#276] display helpers format hours, addresses and unknown networks", () => {
  assert.equal(hourLabel("2026-12-23T07:00:00.000Z"), "07:00");
  assert.equal(lastSeenLabel("2026-12-23T07:00:00.000Z"), "2026-12-23 07:00");
  assert.equal(shortAddress(`0x${"ab".repeat(20)}`), "0xabab…abab");
  assert.equal(networkName("31337"), "Local Hardhat");
  assert.equal(networkName("11155111"), "Sepolia");
  assert.equal(networkName("999"), "Chain 999");
});
