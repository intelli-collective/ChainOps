import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TextInput } from "#ui/fields";
import { mapProblemFields } from "./forms/problem-fields.ts";

const code = "PLATFORM_VALIDATION_FAILED";
const field = (path, message) => ({ path, message, code });
const problem = (errors) => ({
  type: "urn:chainops:problem:platform-validation-failed",
  title: "Validation failed",
  status: 400,
  detail: "Some fields need attention.",
  instance: "/api/v1/example",
  code,
  correlationId: "synthetic",
  errors,
});

test("[#105] server field errors display safely and preserve repeated and unmatched feedback", () => {
  const feedback = mapProblemFields(
    problem([
      field("items.0.name", "Use a unique <name>."),
      field("items.0.name", "Use at most 40 characters."),
      field("items[0].name", "Unknown path retained."),
      field("", "Review the submission."),
      field("__proto__", "Unregistered property retained."),
    ]),
    ["items.0.name"],
  );
  assert.equal(feedback.kind, "validation");
  assert.deepEqual(
    [...feedback.fields],
    [["items.0.name", ["Use a unique <name>.", "Use at most 40 characters."]]],
  );
  assert.deepEqual(feedback.summary, [
    "Unknown path retained.",
    "Review the submission.",
    "Unregistered property retained.",
  ]);
  const html = renderToStaticMarkup(
    h(TextInput, { label: "Name", errors: feedback.fields.get("items.0.name") }),
  );
  assert.match(html, /aria-invalid="true"/);
  assert.match(html, /Use a unique &lt;name&gt;\..*Use at most 40 characters/);
});

test("[#105] malformed validation payloads retain valid entries with a safe summary", () => {
  const feedback = mapProblemFields(
    problem([null, { path: "x", message: "raw" }, field("x", "Valid message")]),
    ["x"],
  );
  assert.deepEqual([...feedback.fields], [["x", ["Valid message"]]]);
  assert.deepEqual(feedback.summary, ["Some fields need attention."]);
  assert.deepEqual(mapProblemFields(problem(undefined), []).summary, [
    "Some fields need attention.",
  ]);
  assert.deepEqual(mapProblemFields({ ...problem([]), status: 503 }, []), { kind: "other" });
  assert.deepEqual(mapProblemFields(Object.create(problem([])), []), { kind: "other" });
});
