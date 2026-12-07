import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ToastProvider } from "#ui/toast";

test("[#105] toast provider mounts an empty stable polite region alongside its children", () => {
  const html = renderToStaticMarkup(h(ToastProvider, null, h("p", null, "Content")));
  assert.match(
    html,
    /<p>Content<\/p><div role="status" aria-live="polite" aria-atomic="false" aria-relevant="additions"[^>]*><\/div>/,
  );
  assert.doesNotMatch(html, /<ol/);
});
