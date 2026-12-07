import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Dialog } from "#ui/dialog";

test("[#105] modal markup has an accessible name, description and explicit close", () => {
  const html = renderToStaticMarkup(
    h(
      Dialog,
      {
        open: true,
        onOpenChange() {},
        title: "Edit an example",
        description: "Synthetic details.",
        footer: h("button", null, "Save"),
      },
      h("p", null, "Body"),
    ),
  );
  const [, name, description] =
    /<dialog[^>]+aria-labelledby="([^"]+)" aria-describedby="([^"]+)"/.exec(html);
  assert.ok(html.includes(`id="${name}"`));
  assert.ok(html.includes(`id="${description}"`));
  assert.ok(html.includes('aria-label="Close dialog"'));
  assert.match(html, /<footer[^>]*><button>Save/);
});
