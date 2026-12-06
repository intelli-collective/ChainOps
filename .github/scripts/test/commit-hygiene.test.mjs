import assert from "node:assert/strict";
import { test } from "node:test";
import { checkCommits } from "../commit-hygiene.mjs";

const dev = { login: "Dev1", type: "User" };

/** @returns {import("../commit-hygiene.mjs").PullCommit} */
function commit(message, { author = dev, committer = dev } = {}) {
  return { sha: "abcdef1234567", commit: { message }, author, committer };
}

const clean = "feat(m1): add thing\n\nRefs #1";

test("[T-P-003 commit-hygiene] passes clean commits by a developer", () => {
  assert.deepEqual(checkCommits([commit(clean)]), []);
});

test("[#343] passes a commit by another team member, e.g. a lead adding review docs", () => {
  const lead = { login: "Lead1", type: "User" };
  assert.deepEqual(
    checkCommits([commit(clean), commit(clean, { author: lead, committer: lead })]),
    [],
  );
});

test("[T-P-003 commit-hygiene] allows a human pair co-author", () => {
  const message = `${clean}\nCo-authored-by: A Person <a.person@example.com>`;
  assert.deepEqual(checkCommits([commit(message)]), []);
});

const aiTrailers = [
  "Co-Authored-By: Claude <noreply@anthropic.com>",
  "co-authored-by: Claude Opus <noreply@example.com>",
  "Co-authored-by: Codex <codex@openai.com>",
  "Co-authored-by: Copilot <copilot@github.com>",
  "Co-authored-by: Cursor Agent <cursoragent@cursor.com>",
  "Co-authored-by: Gemini <gemini@google.com>",
  "Co-authored-by: some-bot <bot@example.com>",
];
for (const trailer of aiTrailers) {
  test(`[T-P-003 commit-hygiene] fails on '${trailer}'`, () => {
    const problems = checkCommits([commit(`${clean}\n${trailer}`)]);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /AI tool or vendor/);
  });
}

test("[T-P-003 commit-hygiene] fails on a Claude-Session trailer", () => {
  const problems = checkCommits([
    commit(`${clean}\nClaude-Session: https://claude.ai/code/session_x`),
  ]);
  assert.match(problems.join("\n"), /Claude-Session/);
});

test("[T-P-003 commit-hygiene] fails when the committer is GitHub's web-flow", () => {
  const problems = checkCommits([
    commit(clean, { committer: { login: "web-flow", type: "User" } }),
  ]);
  assert.match(problems.join("\n"), /committer @web-flow is not a developer/);
});

test("[T-P-003 commit-hygiene] fails when the author is a bot", () => {
  const bot = { login: "dependabot[bot]", type: "Bot" };
  const problems = checkCommits([commit(clean, { author: bot, committer: bot })]);
  assert.equal(problems.length, 2);
  assert.match(problems[0], /is a bot/);
});

test("[T-P-003 commit-hygiene] fails when the email is not linked to an account", () => {
  const problems = checkCommits([commit(clean, { author: null })]);
  assert.match(problems.join("\n"), /author email is not linked/);
});

test("[T-P-003 commit-hygiene] reports every bad commit, not only the first", () => {
  const bad = `${clean}\nCo-Authored-By: Claude <noreply@anthropic.com>`;
  assert.equal(checkCommits([commit(bad), commit(clean), commit(bad)]).length, 2);
});
