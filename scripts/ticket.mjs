import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const usage =
  "Usage: node scripts/ticket.mjs ready [--module m1|m2|m3|m4|m5|platform] | show <T-id>";

/** Exact-title matches only. Ambiguous/missing issues and dependencies fail closed. */
export function selectReady(tickets, issues, prs, module) {
  const byId = new Map(tickets.map((ticket) => [ticket.id, ticket]));
  if (byId.size !== tickets.length) throw new Error("Duplicate ticket IDs in tickets.json");
  const matches = (ticket) => issues.filter((issue) => issue.title === ticket?.title);
  const warnings = [];
  const ready = [];
  for (const ticket of tickets) {
    if (module && ticket.module !== module) continue;
    const found = matches(ticket);
    if (found.length !== 1) {
      warnings.push(`${ticket.id}: expected one exact-title issue, found ${found.length}`);
      continue;
    }
    const issue = found[0];
    if (issue.state !== "OPEN") continue;
    if (
      !ticket.depends_on.every((id) => {
        const dependency = matches(byId.get(id));
        return dependency.length === 1 && dependency[0].state === "CLOSED";
      })
    )
      continue;
    if (prs.some((pr) => pr.headRefName.startsWith(`${issue.number}-`))) continue;
    ready.push({ ticket, issue });
  }
  return { ready, warnings };
}

export function runTicket(args, { tickets, run = execFileSync } = {}) {
  if (!tickets)
    tickets = JSON.parse(
      readFileSync(resolve(root, "docs/predev/07-Development-Plan/tickets.json"), "utf8"),
    );
  if (args[0] === "show" && args.length === 2) {
    const ticket = tickets.find((entry) => entry.id === args[1]);
    if (!ticket) throw new Error(`Unknown ticket: ${args[1]}`);
    return JSON.stringify(ticket, null, 2);
  }
  const module = args.length === 3 && args[1] === "--module" ? args[2] : undefined;
  if (args[0] !== "ready" || !(args.length === 1 || (module && /^(m[1-5]|platform)$/.test(module))))
    throw new Error(usage);
  const options = {
    cwd: root,
    encoding: "utf8",
    timeout: 10_000,
    maxBuffer: 10 * 1024 * 1024,
    windowsHide: true,
  };
  const issues = JSON.parse(
    run(
      "gh",
      ["issue", "list", "--state", "all", "--limit", "10000", "--json", "number,title,state"],
      options,
    ),
  );
  const prs = JSON.parse(
    run(
      "gh",
      ["pr", "list", "--state", "open", "--limit", "10000", "--json", "number,headRefName"],
      options,
    ),
  );
  if (issues.length >= 10000 || prs.length >= 10000)
    throw new Error("Listing limit reached; readiness cannot be determined safely");
  const result = selectReady(tickets, issues, prs, module);
  for (const warning of result.warnings) process.stderr.write(`${warning}\n`);
  return (
    result.ready
      .map(({ ticket, issue }) => `${ticket.id} #${issue.number} ${ticket.title}`)
      .join("\n") || "No ready tickets."
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.stdout.write(`${runTicket(process.argv.slice(2))}\n`);
  } catch {
    process.stderr.write(
      `${usage}\nUnable to determine tickets; check the ticket ID, gh authentication and repository access.\n`,
    );
    process.exitCode = 1;
  }
}
