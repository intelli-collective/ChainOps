import assert from "node:assert/strict";
import { test } from "node:test";
import { checkBody, checkTitle } from "../pr-checks.mjs";

const lists = { types: ["feat", "ci", "docs"], scopes: ["m1", "platform", "docs"] };

test("[T-P-003 pr-title] accepts a conventional title", () => {
  assert.deepEqual(
    checkTitle("ci(platform): add pr checks for lint, types, unit tests and commits", lists),
    [],
  );
});

test("[T-P-003 pr-title] accepts a breaking change marker", () => {
  assert.deepEqual(checkTitle("feat(m1)!: drop the old run shape", lists), []);
});

const badTitles = {
  "no type or scope": "updated stuff",
  "no scope": "feat: add thing",
  "unknown type": "feature(m1): add thing",
  "unknown scope": "feat(m9): add thing",
  "upper case description": "feat(m1): Add thing",
  "an upper case word, as commitlint does": "ci(platform): add PR checks",
  "full stop": "feat(m1): add thing.",
  "too long": `feat(m1): ${"a".repeat(63)}`,
  "empty description": "feat(m1): ",
};
for (const [name, title] of Object.entries(badTitles)) {
  test(`[T-P-003 pr-title] rejects ${name}`, () => {
    assert.notDeepEqual(checkTitle(title, lists), []);
  });
}

test("[T-P-003 pr-body] accepts Closes #n anywhere in the body", () => {
  assert.deepEqual(checkBody("## Summary\nAdds CI.\n\nCloses #80\n"), []);
  assert.deepEqual(checkBody("closes #80"), []);
});

const badBodies = {
  "an empty body": "",
  "no closing keyword": "Refs #80",
  "a template placeholder": "Closes #<n>",
  "a reference only inside an HTML comment": "<!-- Closes #80 -->\nSummary",
  "a keyword glued to a word": "Encloses #80",
};
for (const [name, body] of Object.entries(badBodies)) {
  test(`[T-P-003 pr-body] rejects ${name}`, () => {
    assert.notDeepEqual(checkBody(body), []);
  });
}
