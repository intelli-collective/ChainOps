// PR title and body checks for ci.yml (ADR-030 rules 2.1 and 4.1, ADR-001 rule 11).
// The body check is traceability only: it is not acceptance or merge authorization.
// Usage: node .github/scripts/pr-checks.mjs title|body
// The title and body come from PR_TITLE and PR_BODY, never from the command line,
// so PR text is never parsed by the shell.
import { pathToFileURL } from "node:url";

const HEADER_MAX = 72;
const HTML_COMMENT = /<!--[\s\S]*?(?:-->|$)/g;
const ISSUE_REF = /(?:^|[^\w])(?:closes|refs) #\d+\b/im;

/**
 * Problems with a PR title; an empty list means the title is valid.
 * Same rules as commitlint.config.js for a commit header.
 *
 * @param {string} title
 * @param {{ types: string[], scopes: string[] }} lists allowed types and scopes
 * @returns {string[]}
 */
export function checkTitle(title, { types, scopes }) {
  const match = /^([a-z]+)\(([a-z0-9-]+)\)(!)?: (.+)$/.exec(title);
  if (!match) return ["title must look like '<type>(<scope>): <description>'"];
  const [, type, scope, , subject] = match;
  const problems = [];
  if (!types.includes(type)) problems.push(`type '${type}' is not one of: ${types.join(", ")}`);
  if (!scopes.includes(scope))
    problems.push(`scope '${scope}' is not one of: ${scopes.join(", ")}`);
  if (title.length > HEADER_MAX)
    problems.push(`title is ${title.length} characters; the limit is ${HEADER_MAX}`);
  if (subject !== subject.toLowerCase()) problems.push("description must be lower case");
  if (subject.endsWith(".")) problems.push("description must not end with a full stop");
  if (subject.trim() !== subject) problems.push("description must not start or end with spaces");
  return problems;
}

/**
 * Problems with a PR body; an empty list means it links the ticket.
 * Text inside HTML comments (the PR template's hints) does not count.
 *
 * @param {string} body
 * @returns {string[]}
 */
export function checkBody(body) {
  const visible = body.replace(HTML_COMMENT, "");
  return ISSUE_REF.test(visible)
    ? []
    : ["body must contain 'Closes #<issue>' (final) or 'Refs #<issue>' (approved partial)"];
}

/** Types and scopes from the commitlint config, so the title and commit rules never drift. */
async function loadLists() {
  const { default: config } = await import(
    new URL("../../commitlint.config.js", import.meta.url).href
  );
  return { types: config.rules["type-enum"][2], scopes: config.rules["scope-enum"][2] };
}

async function main(kind) {
  let problems;
  if (kind === "title") problems = checkTitle(process.env.PR_TITLE ?? "", await loadLists());
  else if (kind === "body") problems = checkBody(process.env.PR_BODY ?? "");
  else {
    console.error("usage: pr-checks.mjs title|body");
    return 2;
  }
  for (const problem of problems) console.error(`::error title=pr-${kind}::${problem}`);
  if (problems.length === 0) console.log(`pr-${kind}: ok`);
  return problems.length === 0 ? 0 : 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = await main(process.argv[2]);
}
