import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Checkbox, Select, Textarea, TextInput } from "#ui/fields";

test("[#105] labels, descriptions and errors reference the right native input", () => {
  const html = renderToStaticMarkup(
    h(TextInput, {
      label: "Email",
      id: "email",
      type: "email",
      name: "email",
      required: true,
      description: "Use a work address.",
      errors: ["Invalid <address>.", "Try again."],
      autoComplete: "email",
      "aria-describedby": "external external",
    }),
  );
  assert.match(html, /<label[^>]+for="email"/);
  assert.match(html, /<input[^>]+aria-describedby="external email-description email-errors"/);
  assert.match(html, /<input[^>]+aria-invalid="true"/);
  assert.match(html, /<input[^>]+type="email"/);
  assert.match(html, /<input[^>]+required=""/);
  assert.match(html, /autoComplete="email"/);
  assert.match(html, /Invalid &lt;address&gt;.*Try again/);
});

test("[#105] text controls keep explicit native state and generate unique ids", () => {
  const text = renderToStaticMarkup(
    h(
      "div",
      null,
      h(Textarea, { label: "Notes", defaultValue: "read me", readOnly: true }),
      h(TextInput, { label: "Title", value: "current", disabled: true }),
    ),
  );
  assert.match(text, /<textarea[^>]+readOnly=""[^>]*>read me/);
  assert.match(text, /<input[^>]+disabled=""[^>]+value="current"/);
  const labels = [...text.matchAll(/for="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(labels).size, 2);
  for (const id of labels) assert.ok(text.includes(`id="${id}"`));
});

test("[#105] select and checkbox retain native options, names and checked state", () => {
  const html = renderToStaticMarkup(
    h(
      "form",
      null,
      h(
        Select,
        { label: "Severity", name: "severity", defaultValue: "warning", required: true },
        h("option", { value: "" }, "Choose"),
        h("option", { value: "warning" }, "Warning"),
      ),
      h(Checkbox, {
        label: "Send updates",
        name: "updates",
        value: "yes",
        defaultChecked: true,
        disabled: true,
      }),
    ),
  );
  assert.match(html, /<select[^>]+name="severity"[^>]+required=""/);
  assert.match(html, /<option[^>]+value="warning"[^>]+selected="">Warning/);
  assert.match(html, /<input[^>]+type="checkbox"[^>]+name="updates"[^>]+checked=""/);
  assert.match(html, /<input[^>]+disabled=""/);
});
