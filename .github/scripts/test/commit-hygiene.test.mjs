import assert from "node:assert/strict";
import { test } from "node:test";
import { checkCommits, isMainCommit } from "../commit-hygiene.mjs";

const dev = { login: "Dev1", type: "User" };

/** @returns {import("../commit-hygiene.mjs").PullCommit} */
function commit(message, { author = dev, committer = dev } = {}) {
  return { sha: "abcdef1234567", commit: { message }, author, committer };
}

const clean = "feat(m1): add thing\n\nRefs #1";

test("[T-P-003 commit-hygiene] passes clean commits by a developer", async () => {
  assert.deepEqual(await checkCommits([commit(clean)]), []);
});

test("[#343] passes a commit by another team member, e.g. a lead adding review docs", async () => {
  const lead = { login: "Lead1", type: "User" };
  assert.deepEqual(
    await checkCommits([commit(clean), commit(clean, { author: lead, committer: lead })]),
    [],
  );
});

test("[T-P-003 commit-hygiene] allows a human pair co-author", async () => {
  const message = `${clean}\nCo-authored-by: A Person <a.person@example.com>`;
  assert.deepEqual(await checkCommits([commit(message)]), []);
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
  test(`[T-P-003 commit-hygiene] fails on '${trailer}'`, async () => {
    const problems = await checkCommits([commit(`${clean}\n${trailer}`)]);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /AI tool or vendor/);
  });
}

test("[T-P-003 commit-hygiene] fails on a Claude-Session trailer", async () => {
  const problems = await checkCommits([
    commit(`${clean}\nClaude-Session: https://claude.ai/code/session_x`),
  ]);
  assert.match(problems.join("\n"), /Claude-Session/);
});

test("[T-P-003 commit-hygiene] fails when the committer is GitHub's web-flow", async () => {
  const problems = await checkCommits([
    commit(clean, { committer: { login: "web-flow", type: "User" } }),
  ]);
  assert.match(problems.join("\n"), /committer @web-flow is not a developer/);
});

test("[T-P-003 commit-hygiene] fails when the author is a bot", async () => {
  const bot = { login: "dependabot[bot]", type: "Bot" };
  const problems = await checkCommits([commit(clean, { author: bot, committer: bot })]);
  assert.equal(problems.length, 2);
  assert.match(problems[0], /is a bot/);
});

test("[T-P-003 commit-hygiene] fails when the email is not linked to an account", async () => {
  const problems = await checkCommits([commit(clean, { author: null })]);
  assert.match(problems.join("\n"), /author email is not linked/);
});

test("[T-P-003 commit-hygiene] reports every bad commit, not only the first", async () => {
  const bad = `${clean}\nCo-Authored-By: Claude <noreply@anthropic.com>`;
  assert.equal((await checkCommits([commit(bad), commit(clean), commit(bad)])).length, 2);
});

const topic = { ...commit(clean), sha: "1".repeat(40) };
const mainSha = "2".repeat(40);
const headRef = "1-add-thing";
const branchUpdate = {
  baseRef: "main",
  headRef,
  isMainCommit: async (sha) => sha === mainSha,
};
const webFlow = { login: "web-flow", type: "User" };
const update = {
  ...commit(`Merge branch 'main' into ${headRef}`, { committer: webFlow }),
  commit: {
    message: `Merge branch 'main' into ${headRef}`,
    verification: { verified: true, reason: "valid" },
  },
  parents: [{ sha: topic.sha }, { sha: mainSha }],
};

test("[AC-01] accepts a verified update from main into the PR branch", async () => {
  assert.deepEqual(await checkCommits([topic, update], branchUpdate), []);
});

test("[AC-01] accepts the pinned base and a GitHub-confirmed ancestor", async () => {
  const laterMain = "3".repeat(40);
  const compare = async (path) => {
    assert.equal(path, `compare/${mainSha}...${laterMain}?per_page=1`);
    return { status: "ahead", merge_base_commit: { sha: mainSha } };
  };
  assert.equal(await isMainCommit(compare, mainSha, mainSha), true);
  assert.equal(await isMainCommit(compare, mainSha, laterMain), true);
  const diverged = async () => ({ status: "diverged", merge_base_commit: { sha: topic.sha } });
  assert.equal(await isMainCommit(diverged, mainSha, laterMain), false);
});

const rejectedUpdates = [
  ["web-flow author", { author: webFlow }],
  ["unlinked author", { author: null }],
  ["bot author", { author: { login: "ci[bot]", type: "Bot" } }],
  [
    "unsigned merge",
    { commit: { ...update.commit, verification: { verified: false, reason: "unsigned" } } },
  ],
  ["web edit or rebase", { parents: [{ sha: topic.sha }] }],
  [
    "merge into a different branch",
    { commit: { ...update.commit, message: "Merge branch 'main' into other" } },
  ],
  ["merge into a different base", {}, { ...branchUpdate, baseRef: "release" }],
  ["merge with an unknown first parent", { parents: [{ sha: "3".repeat(40) }, { sha: mainSha }] }],
  ["merge from outside main", { parents: [{ sha: topic.sha }, { sha: "3".repeat(40) }] }],
];

for (const [name, overrides, context = branchUpdate] of rejectedUpdates) {
  test(`[AC-02] rejects ${name}`, async () => {
    const problems = await checkCommits([topic, { ...update, ...overrides }], context);
    assert.match(problems.join("\n"), /committer @web-flow is not a developer/);
  });
}

test("[AC-02] still checks prohibited trailers on verified updates", async () => {
  const problems = await checkCommits(
    [
      topic,
      {
        ...update,
        commit: {
          ...update.commit,
          message: `${update.commit.message}\n\n${aiTrailers[0]}\nClaude-Session: placeholder`,
        },
      },
    ],
    branchUpdate,
  );
  assert.deepEqual(
    problems.map((problem) => problem.slice(9)),
    ["has a Co-Authored-By trailer naming an AI tool or vendor", "has a Claude-Session trailer"],
  );
});
