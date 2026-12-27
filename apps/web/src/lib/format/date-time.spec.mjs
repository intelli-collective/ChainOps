import assert from "node:assert/strict";
import test from "node:test";
import { formatDateTime } from "#format/date-time";

test("[#566] renders Sri Lankan local time while preserving the UTC instant", () => {
  assert.deepEqual(formatDateTime("2026-12-27T12:00:00.000Z", "Asia/Colombo"), {
    text: "27 Dec 2026, 17:30:00 GMT+5:30",
    dateTime: "2026-12-27T12:00:00.000Z",
  });
});

test("[#566] calendar dates roll over in the selected timezone", () => {
  const value = "2026-12-27T22:00:00.000Z";
  assert.equal(formatDateTime(value, "Asia/Colombo", "date").text, "28 Dec 2026");
  assert.equal(formatDateTime(value, "UTC", "date").text, "27 Dec 2026");
  assert.equal(formatDateTime(value, "Asia/Colombo", "hour").text, "03:30");
});

test("[#566] daylight saving changes the displayed clock and offset", () => {
  assert.equal(
    formatDateTime("2026-03-08T06:30:00.000Z", "America/New_York").text,
    "08 Mar 2026, 01:30:00 GMT-5",
  );
  assert.equal(
    formatDateTime("2026-03-08T07:30:00.000Z", "America/New_York").text,
    "08 Mar 2026, 03:30:00 GMT-4",
  );
});

test("[#566] rejects invalid or timezone-ambiguous values without crashing the UI", () => {
  for (const value of [
    null,
    undefined,
    "bad",
    "2026-12-27",
    "2026-12-27T12:00:00",
    "2026-02-31T12:00:00.000Z",
    new Date(NaN),
  ]) {
    assert.equal(formatDateTime(value, "Asia/Colombo"), null);
  }
  assert.equal(formatDateTime("2026-12-27T12:00:00.000Z", "invalid-zone"), null);
});
