import assert from "node:assert/strict";
import { test } from "node:test";
import { hasRefsFooter } from "../commitlint-refs.js";

const header = "feat(m1): add thing";

const accepted = {
  "a footer alone": `${header}\n\nRefs #1`,
  "a body and a footer": `${header}\n\nWhy it changed.\n\nRefs #1\n`,
  "other trailers around it": `${header}\n\nRefs #1\nCo-authored-by: A Person <a@example.com>`,
  "a breaking change footer": `${header}\n\nBREAKING CHANGE: the shape changed\nRefs #1`,
  "git comment lines after it": `${header}\n\nRefs #1\n\n# Please enter the commit message\n#\n`,
  "a verbose diff after it": `${header}\n\nRefs #1\n# ------------------------ >8 ------------------------\ndiff --git a/x b/x`,
};

const rejected = {
  "no reference": `${header}\n\nWhy it changed.`,
  "text on the line after it": `${header}\n\nRefs #1\nbody after`,
  "a paragraph after it": `${header}\n\nRefs #1\n\nbody after`,
  "an inline mention": `${header}\n\nSee Refs #1 inline`,
  "an empty message": "",
};

for (const [name, message] of Object.entries(accepted)) {
  test(`accepts ${name}`, () => assert.equal(hasRefsFooter(message), true));
}

for (const [name, message] of Object.entries(rejected)) {
  test(`rejects ${name}`, () => assert.equal(hasRefsFooter(message), false));
}
