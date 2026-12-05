// commit-hygiene check for ci.yml (ADR-030 rule 3.3).
// Fails if any PR commit has a bot author/committer or a non-merge commit is not by the PR author,
// a co-author trailer naming an AI tool or vendor, or a Claude-Session trailer.
// Reads PR metadata only, through the GitHub REST API; it runs no PR code.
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
 *   commit: { message: string },
 *   parents?: { sha: string }[],
 *   author: GitHubUser,
 *   committer: GitHubUser,
 * }} PullCommit  one item of GET /repos/{owner}/{repo}/pulls/{n}/commits
 */

/** @param {GitHubUser} user */
function isBot(user) {
  return user?.type === "Bot" || /\[bot\]$/i.test(user?.login ?? "");
}

/**
 * @param {GitHubUser} user
 * @param {"author" | "committer"} role
 * @param {string} prAuthor
 * @param {boolean} isMergeCommit
 * @returns {string | null}
 */
function identityProblem(user, role, prAuthor, isMergeCommit = false) {
  if (!user) return `${role} email is not linked to a GitHub account (expected @${prAuthor})`;
  if (isBot(user)) return `${role} @${user.login} is a bot`;
  if (!isMergeCommit && user.login.toLowerCase() !== prAuthor.toLowerCase())
    return `${role} @${user.login} is not the PR author @${prAuthor}`;
  return null;
}

/**
 * Problems in the PR's commits; an empty list means every commit is clean.
 *
 * @param {PullCommit[]} commits
 * @param {string} prAuthor login of the PR author
 * @returns {string[]}
 */
export function checkCommits(commits, prAuthor) {
  const problems = [];
  for (const c of commits) {
    const short = c.sha.slice(0, 7);
    const isMergeCommit = (c.parents?.length ?? 0) > 1;
    for (const p of [
      identityProblem(c.author, "author", prAuthor, isMergeCommit),
      identityProblem(c.committer, "committer", prAuthor, isMergeCommit),
    ]) {
      if (p) problems.push(`${short}: ${p}`);
    }
    const lines = c.commit.message.split("\n");
    if (lines.some((line) => AI_CO_AUTHOR.test(line)))
      problems.push(`${short}: has a Co-Authored-By trailer naming an AI tool or vendor`);
    if (SESSION.test(c.commit.message)) problems.push(`${short}: has a Claude-Session trailer`);
  }
  return problems;
}

/** Every commit of the pull request, from the REST API (read-only token). */
async function fetchCommits({ api, repo, pr, token }) {
  const commits = [];
  for (let page = 1; ; page += 1) {
    const res = await fetch(`${api}/repos/${repo}/pulls/${pr}/commits?per_page=100&page=${page}`, {
      headers: {
        accept: "application/vnd.github+json",
        authorization: `Bearer ${token}`,
        "x-github-api-version": "2022-11-28",
      },
    });
    if (!res.ok) throw new Error(`GitHub API answered ${res.status} for the PR commits`);
    const batch = await res.json();
    commits.push(...batch);
    if (batch.length < 100) return commits;
  }
}

async function main() {
  const { GITHUB_API_URL, GITHUB_REPOSITORY, PR_NUMBER, PR_AUTHOR, GITHUB_TOKEN } = process.env;
  if (!GITHUB_REPOSITORY || !PR_NUMBER || !PR_AUTHOR || !GITHUB_TOKEN) {
    console.error("::error::GITHUB_REPOSITORY, PR_NUMBER, PR_AUTHOR and GITHUB_TOKEN are required");
    return 2;
  }
  const commits = await fetchCommits({
    api: GITHUB_API_URL ?? "https://api.github.com",
    repo: GITHUB_REPOSITORY,
    pr: PR_NUMBER,
    token: GITHUB_TOKEN,
  });
  const problems = checkCommits(commits, PR_AUTHOR);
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
