import "./dom-env.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { act, createElement as h } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { LocalTime } from "#ui/local-time";

const { document } = globalThis;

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

test("[#566] hydration switches UTC markup to browser-local time without mismatch errors", async (t) => {
  const original = Intl.DateTimeFormat.prototype.resolvedOptions;
  t.mock.method(Intl.DateTimeFormat.prototype, "resolvedOptions", function () {
    return { ...original.call(this), timeZone: "Asia/Colombo" };
  });
  const element = h(LocalTime, { value: "2026-12-27T12:00:00.000Z" });
  const container = document.createElement("div");
  container.innerHTML = renderToString(element);
  document.body.append(container);
  const errors = [];
  let root;
  try {
    await act(async () => {
      root = hydrateRoot(container, element, { onRecoverableError: (error) => errors.push(error) });
    });
    assert.equal(container.textContent, "27 Dec 2026, 17:30:00 GMT+5:30");
    assert.equal(
      container.querySelector("time").getAttribute("datetime"),
      "2026-12-27T12:00:00.000Z",
    );
    assert.deepEqual(errors, []);
  } finally {
    if (root) await act(async () => root.unmount());
    container.remove();
  }
});
