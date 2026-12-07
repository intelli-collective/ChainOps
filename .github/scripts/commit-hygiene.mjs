// commit-hygiene check for ci.yml (ADR-030 rule 3.3).
// Checks PR commit identities and trailers, with an exception for verified branch updates.
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

// ADR-030 r3.3: (?i)co-authored-by:.*(claude|anthropic|codex|openai|chatgpt|copilot|cursor|gemini|bot)
const AI_CO_AUTHOR =
  /co-authored-by:.*(claude|anthropic|codex|openai|chatgpt|copilot|cursor|gemini|bot)/i;
const SESSION = /^\s*claude-session:/im;
// GitHub's REST endpoint lists at most 250 commits for a pull request.
const API_COMMIT_LIMIT = 250;

/**
 * @typedef {{ login: string, type?: string } | null} GitHubUser
 * @typedef {{
 *   sha: string,
 *   commit: { message: string, verification?: { verified: boolean, reason: string } },
 *   parents?: { sha: string }[],
 *   author: GitHubUser,
 *   committer: GitHubUser,
 * }} PullCommit  one item of GET /repos/{owner}/{repo}/pulls/{n}/commits
 * @typedef {{
 *   baseRef: string,
 *   headRef: string,
 *   isMainCommit: (sha: string) => Promise<boolean>,
 * }} BranchUpdateCheck
 */

/** @param {GitHubUser} user */
function isBot(user) {
  return user?.type === "Bot" || /\[bot\]$/i.test(user?.login ?? "");
}

/**
 * @param {GitHubUser} user
 * @param {"author" | "committer"} role
 * @returns {string | null}
 */
function identityProblem(user, role) {
  if (!user) return `${role} email is not linked to a GitHub account`;
  if (isBot(user)) return `${role} @${user.login} is a bot`;
  if (user.login.toLowerCase() === "web-flow") return `${role} @web-flow is not a developer`;
  return null;
}

/**
 * Problems in the PR's commits; an empty list means every commit is clean.
 *
 * @param {PullCommit[]} commits
 * @param {BranchUpdateCheck} [branchUpdate]
 * @returns {Promise<string[]>}
 */
export async function checkCommits(commits, branchUpdate) {
  const problems = [];
  const prShas = new Set(commits.map((commit) => commit.sha));
  for (const c of commits) {
    const short = c.sha.slice(0, 7);
    const authorProblem = identityProblem(c.author, "author");
    const committerProblem = identityProblem(c.committer, "committer");
    const lines = c.commit.message.split("\n");
    const verification = c.commit.verification;

    // GitHub signs other web UI operations too. Match the update's subject and both
    // parents, then verify the merged commit is on the PR's main history.
    const verifiedUpdate =
      branchUpdate?.baseRef === "main" &&
      c.author?.type === "User" &&
      !authorProblem &&
      c.committer?.type === "User" &&
      c.committer.login.toLowerCase() === "web-flow" &&
      verification?.verified === true &&
      verification.reason === "valid" &&
      lines[0] === `Merge branch 'main' into ${branchUpdate.headRef}` &&
      c.parents?.length === 2 &&
      c.parents[0].sha !== c.parents[1].sha &&
      prShas.has(c.parents[0].sha) &&
      !prShas.has(c.parents[1].sha) &&
      (await branchUpdate.isMainCommit(c.parents[1].sha));

    if (authorProblem) problems.push(`${short}: ${authorProblem}`);
    if (committerProblem && !verifiedUpdate) problems.push(`${short}: ${committerProblem}`);
    if (lines.some((line) => AI_CO_AUTHOR.test(line)))
      problems.push(`${short}: has a Co-Authored-By trailer naming an AI tool or vendor`);
    if (SESSION.test(c.commit.message)) problems.push(`${short}: has a Claude-Session trailer`);
  }
  return problems;
}

/** Every commit of the pull request, from the REST API (read-only token). */
async function fetchCommits(get, pr) {
  const commits = [];
  for (let page = 1; ; page += 1) {
    const batch = await get(`pulls/${pr}/commits?per_page=100&page=${page}`);
    commits.push(...batch);
    if (batch.length < 100) return commits;
  }
}

/** Compare immutable SHAs so a later push to main cannot change the result. */
export async function isMainCommit(get, sha, baseSha) {
  const shaPattern = /^[0-9a-f]{40}$/;
  if (!shaPattern.test(sha) || !shaPattern.test(baseSha)) return false;
  if (sha === baseSha) return true;

  const comparison = await get(`compare/${sha}...${baseSha}?per_page=1`);
  return comparison.status === "ahead" && comparison.merge_base_commit?.sha === sha;
}

async function main() {
  const { GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_EVENT_PATH, PR_NUMBER, GITHUB_TOKEN } =
    process.env;
  if (!GITHUB_REPOSITORY || !GITHUB_EVENT_PATH || !PR_NUMBER || !GITHUB_TOKEN) {
    console.error(
      "::error::GITHUB_REPOSITORY, GITHUB_EVENT_PATH, PR_NUMBER and GITHUB_TOKEN are required",
    );
    return 2;
  }
  const { pull_request: pullRequest } = JSON.parse(await readFile(GITHUB_EVENT_PATH, "utf8"));
  const api = GITHUB_API_URL ?? "https://api.github.com";
  const get = async (path) => {
    const res = await fetch(`${api}/repos/${GITHUB_REPOSITORY}/${path}`, {
      headers: {
        accept: "application/vnd.github+json",
        authorization: `Bearer ${GITHUB_TOKEN}`,
        "x-github-api-version": "2022-11-28",
      },
    });
    if (!res.ok) throw new Error(`GitHub API answered ${res.status} for ${path}`);
    return res.json();
  };
  const commits = await fetchCommits(get, PR_NUMBER);
  const problems = await checkCommits(commits, {
    baseRef: pullRequest.base.ref,
    headRef: pullRequest.head.ref,
    isMainCommit: (sha) => isMainCommit(get, sha, pullRequest.base.sha),
  });
  if (commits.length >= API_COMMIT_LIMIT)
    problems.push(
      `PR has ${API_COMMIT_LIMIT}+ commits; the API cannot list them all, so split the PR`,
    );
  for (const problem of problems) console.error(`::error title=commit-hygiene::${problem}`);
  if (problems.length === 0) console.log(`commit-hygiene: ${commits.length} commit(s) ok`);
  return problems.length === 0 ? 0 : 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = await main();
}
