import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { renderToString } from "react-dom/server";
import { LocalTime } from "#ui/local-time";

test("[#566] SSR uses UTC even when the rendering host has a different timezone", (t) => {
  const original = Intl.DateTimeFormat.prototype.resolvedOptions;
  t.mock.method(Intl.DateTimeFormat.prototype, "resolvedOptions", function () {
    return { ...original.call(this), timeZone: "Asia/Colombo" };
  });
  const html = renderToString(h(LocalTime, { value: "2026-12-27T12:00:00.000Z" }));
  assert.match(html, /27 Dec 2026, 12:00:00 GMT/);
  assert.match(html, /dateTime="2026-12-27T12:00:00.000Z"/);
  assert.doesNotMatch(html, /17:30:00/);
});

test("[#566] missing timestamps render a placeholder rather than an invalid time", () => {
  assert.equal(renderToString(h(LocalTime, { value: null })), "—");
});
