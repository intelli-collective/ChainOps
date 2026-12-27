import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";
import process from "node:process";
import { URL } from "node:url";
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

test("[#566] monitoring timestamps with UTC seconds render the same instant as milliseconds", () => {
  assert.deepEqual(formatDateTime("2026-12-20T11:30:00Z", "Asia/Colombo"), {
    text: "20 Dec 2026, 17:00:00 GMT+5:30",
    dateTime: "2026-12-20T11:30:00.000Z",
  });
  assert.equal(formatDateTime("2026-02-31T11:30:00Z", "Asia/Colombo"), null);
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

test("[#566] local event-filter inputs preserve the intended UTC instant across midnight and DST", () => {
  const moduleUrl = new URL("./date-time.ts", import.meta.url).href;
  for (const [zone, input, expected] of [
    ["Asia/Colombo", "2026-12-28T03:30", "2026-12-27T22:00:00.000"],
    ["America/New_York", "2026-03-08T03:30", "2026-03-08T07:30:00.000"],
  ]) {
    const source = `import { localDateTimeToUtcInput } from ${JSON.stringify(moduleUrl)}; console.log(localDateTimeToUtcInput(${JSON.stringify(input)}));`;
    const actual = execFileSync(process.execPath, ["--input-type=module", "-e", source], {
      env: { ...process.env, TZ: zone },
      encoding: "utf8",
    }).trim();
    assert.equal(actual, expected);
  }
});
