import assert from "node:assert/strict";
import test from "node:test";
import { formatEth, formatWei } from "#format/eth-wei";
import { formatRelativeTime } from "#format/relative-time";

const now = Date.UTC(2026, 11, 7, 12);
const at = (offset, locale) =>
  formatRelativeTime(new Date(now + offset).toISOString(), { now, locale });

test("[#104] relative time handles both directions, signed unit boundaries and the UTC absolute value", () => {
  assert.deepEqual(at(-999), { text: "now", dateTime: "2026-12-07T11:59:59.001Z" });
  assert.equal(at(1_000).text, "in 1 second");
  assert.equal(at(-59_999).text, "59 seconds ago");
  assert.equal(at(-60_000).text, "1 minute ago");
  assert.equal(at(3_600_000).text, "in 1 hour");
  assert.equal(at(-86_400_000).text, "yesterday");
  assert.equal(at(7 * 86_400_000).text, "Dec 14, 2026");
  assert.equal(at(-60_000, "fr").text, "il y a 1 minute");
  assert.deepEqual(formatRelativeTime(new Date(now), { now: new Date(now) }), at(0));
});

test("[#104] relative time refuses malformed, impossible and timezone-ambiguous timestamps", () => {
  for (const value of [
    "bad",
    "2026-12-07",
    "2026-02-31T00:00:00.000Z",
    "2026-12-07T12:00:00.000",
    new Date(NaN),
  ]) {
    assert.equal(formatRelativeTime(value, { now }), null);
  }
  assert.equal(formatRelativeTime(new Date(now), { now: NaN }), null);
});

test("[#104] ETH and wei preserve exact zero, one wei, 18 decimals and uint256 values", () => {
  assert.equal(formatEth(0n), "0 ETH");
  assert.equal(formatEth("1"), "0.000000000000000001 ETH");
  assert.equal(formatEth("1000000000000000001"), "1.000000000000000001 ETH");
  const max = 2n ** 256n - 1n;
  assert.equal(formatWei(max), `${max} wei`);
  assert.equal(
    formatEth(max),
    "115792089237316195423570985008687907853269984665640564039457.584007913129639935 ETH",
  );
});

test("[#104] compact ETH marks approximation, carry and tiny positive amounts", () => {
  assert.equal(formatEth("12311000000000000", 6), "0.012311 ETH");
  assert.equal(formatEth("999500000000000000", 3), "≈1 ETH");
  assert.equal(formatEth("1500000000000", 6), "≈0.000002 ETH");
  assert.equal(formatEth(1n, 6), "<0.000001 ETH");
  assert.equal(formatEth(1n, 0), "<1 ETH");
  assert.equal(formatEth(0n, 0), "0 ETH");
});

test("[#104] ETH and wei reject malformed, negative, oversized and numeric inputs", () => {
  for (const input of [-1n, "", " 1", "+1", "01", "0.5", "1e18", "-0", "0x1", 1, 2n ** 256n]) {
    assert.equal(formatEth(input), null);
    assert.equal(formatWei(input), null);
  }
  for (const precision of [-1, 19, 0.5, NaN]) assert.equal(formatEth(1n, precision), null);
});
