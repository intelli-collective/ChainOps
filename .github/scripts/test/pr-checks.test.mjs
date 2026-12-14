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

test("[T-P-003 pr-body] accepts Refs #n for partial delivery, in any case", () => {
  for (const body of ["## Summary\nPart one.\n\nRefs #80\n", "refs #80", "REFS #80"]) {
    assert.deepEqual(checkBody(body), [], body);
  }
});

const badBodies = {
  "an empty body": "",
  "a whitespace-only body": " \n\t\n",
  "a number without a keyword": "Fixes the thing from #80",
  "a keyword without a number": "Refs #",
  "a malformed issue number": "Refs #12abc",
  "a partial reference placeholder": "Refs #<n>",
  "a partial reference only inside an HTML comment": "<!-- Refs #80 -->\nSummary",
  "a partial keyword glued to a word": "Prefs #80",
  "a template placeholder": "Closes #<n>",
  "a reference only inside an HTML comment": "<!-- Closes #80 -->\nSummary",
  "a keyword glued to a word": "Encloses #80",
};
for (const [name, body] of Object.entries(badBodies)) {
  test(`[T-P-003 pr-body] rejects ${name}`, () => {
    assert.notDeepEqual(checkBody(body), []);
  });
}
