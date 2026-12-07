import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Dialog } from "#ui/dialog";
import { TypedConfirmDialog } from "#ui/typed-confirm";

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
  assert.ok(html.includes('closedby="closerequest"'));
  assert.ok(html.includes('aria-label="Close dialog"'));
  assert.match(html, /<footer[^>]*><button>Save/);
});

test("[#105] typed confirmation begins empty and submit is associated with the guarded form", () => {
  const props = {
    title: "Confirm the fixture",
    open: true,
    phrase: "EXAMPLE",
    confirmLabel: "Confirm",
    onOpenChange() {},
    onConfirm() {},
  };
  const html = renderToStaticMarkup(h(TypedConfirmDialog, props));
  const [, form] = /<form id="([^"]+)"/.exec(html);
  assert.match(html, /Type EXAMPLE to confirm/);
  const submit = html.match(/<button[^>]+type="submit"[^>]*>/)?.[0];
  assert.ok(submit?.includes(`form="${form}"`));
  assert.ok(submit?.includes('disabled=""'));
  assert.equal(renderToStaticMarkup(h(TypedConfirmDialog, { ...props, open: false })), "");
});

test("[#105] a locked dialog disables native close requests and its explicit close button", () => {
  const html = renderToStaticMarkup(
    h(Dialog, { open: true, title: "Locked", dismissible: false, onOpenChange() {} }),
  );
  assert.match(html, /<dialog[^>]+closedby="none"/);
  const close = html.match(/<button[^>]+aria-label="Close dialog"[^>]*>/)?.[0];
  assert.ok(close?.includes('disabled=""'));
});
