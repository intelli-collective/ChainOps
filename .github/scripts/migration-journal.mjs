// Journal order check for the migrations-check job (SP-06 result, ADR-004 rule 5, DB-31).
// Usage: BASE_SHA=<sha> node .github/scripts/migration-journal.mjs
// `drizzle-kit check`, "no schema changes" and a fresh migrate all pass on a stale migration
// (generated before a newer one on main and merged after it). The Drizzle migrator then skips it
// on every database that already has the newer one. This check fails that history instead.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const JOURNAL_PATH = "apps/api/db/migrations/meta/_journal.json";

/**
 * @typedef {{ idx: number, version: string, when: number, tag: string, breakpoints: boolean }} JournalEntry
 */

/**
 * Problems with the PR journal compared with the base journal; an empty list means it is safe.
 * The base journal must be an unchanged prefix of the PR journal, and `when` must strictly increase.
 *
 * @param {JournalEntry[]} base entries on the base commit (empty when the base has no journal)
 * @param {JournalEntry[]} head entries on the PR head
 * @returns {string[]}
 */
export function checkJournal(base, head) {
  const problems = [];
  base.forEach((entry, i) => {
    if (JSON.stringify(head[i]) !== JSON.stringify(entry)) {
      problems.push(
        `entry ${entry.tag} from main was changed, moved or removed: rebase on main and regenerate your migration (DB-31)`,
      );
    }
  });
  head.forEach((entry, i) => {
    if (i > 0 && entry.when <= head[i - 1].when) {
      problems.push(
        `${entry.tag} is not newer than ${head[i - 1].tag}: delete it and regenerate it on the latest main (DB-31)`,
      );
    }
  });
  return problems;
}

/** Base journal entries, or none when the base commit has no journal yet. */
function readBase(sha) {
  let text;
  try {
    text = execFileSync("git", ["show", `${sha}:${JOURNAL_PATH}`], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    const stderr = String(error.stderr ?? "");
    if (/does not exist|exists on disk, but not in/.test(stderr)) return [];
    throw error;
  }
  return JSON.parse(text).entries;
}

function main() {
  const sha = process.env.BASE_SHA;
  if (!sha) {
    console.error("BASE_SHA is required");
    return 2;
  }
  const problems = checkJournal(
    readBase(sha),
    JSON.parse(readFileSync(JOURNAL_PATH, "utf8")).entries,
  );
  for (const problem of problems) console.error(`::error title=migrations-check::${problem}`);
  if (problems.length === 0) console.log("migration journal order: ok");
  return problems.length === 0 ? 0 : 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = main();
}
