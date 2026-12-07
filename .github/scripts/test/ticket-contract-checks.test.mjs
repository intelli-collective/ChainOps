import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { URL } from "node:url";
import { selectReady, runTicket } from "../../../scripts/ticket.mjs";
import {
  buildCatalogs,
  checkSource,
  formatWarning,
  checkChanges,
} from "../../../scripts/check-contract-names.mjs";

const tickets = [
  { id: "T-P-001", title: "base", module: "platform", depends_on: [] },
  { id: "T-M2-001", title: "ready", module: "m2", depends_on: ["T-P-001"] },
  { id: "T-M2-002", title: "blocked", module: "m2", depends_on: ["T-M2-001"] },
  { id: "T-M3-001", title: "other", module: "m3", depends_on: [] },
];
const issues = tickets.map((ticket, index) => ({
  number: index + 1,
  title: ticket.title,
  state: index ? "OPEN" : "CLOSED",
}));

test("[AC-T-P-032-01] ready --module m2 excludes open dependencies and other modules", () => {
  assert.deepEqual(
    selectReady(tickets, issues, [], "m2").ready.map((item) => item.ticket.id),
    ["T-M2-001"],
  );
  assert.deepEqual(selectReady(tickets, issues, [{ headRefName: "2-started" }], "m2").ready, []);
});

test("[AC-T-P-032-01] missing, renamed, ambiguous and unknown dependencies fail closed", () => {
  for (const changed of [
    issues.slice(1),
    [{ ...issues[0], title: "Base" }, ...issues.slice(1)],
    [...issues, issues[0]],
  ]) {
    assert.deepEqual(selectReady(tickets, changed, [], "m2").ready, []);
  }
  assert.deepEqual(
    selectReady([{ ...tickets[1], depends_on: ["UNKNOWN"] }], issues, [], "m2").ready,
    [],
  );
});

test("[AC-T-P-032-03] show is offline; ready uses only bounded read-only gh calls", () => {
  const calls = [];
  const run = (command, args, options) => {
    calls.push({ command, args, timeout: options.timeout });
    return JSON.stringify(args[0] === "issue" ? issues : []);
  };
  assert.match(runTicket(["show", "T-M2-001"], { tickets, run }), /"id": "T-M2-001"/);
  assert.equal(calls.length, 0);
  assert.match(runTicket(["ready", "--module", "m2"], { tickets, run }), /T-M2-001 #2 ready/);
  assert.equal(calls.length, 2);
  assert.ok(
    calls.every(
      (call) => call.command === "gh" && call.args.includes("list") && call.timeout <= 10_000,
    ),
  );
  assert.throws(() => runTicket(["ready", "--module", "m9"], { tickets, run }), /Usage/);
  assert.throws(() => runTicket(["show", "UNKNOWN"], { tickets, run }), /Unknown ticket/);
});

const read = (path) =>
  readFileSync(new URL(`../../../docs/predev/${path}`, import.meta.url), "utf8");
const catalogs = buildCatalogs({
  enums: read("03-Shared-Data/Shared-Enums-and-States.md"),
  contracts: read("04-Contracts/contracts.d.ts"),
  jobs: read("04-Contracts/Jobs-and-Events.md"),
  errors: read("04-Contracts/Error-Codes.md"),
  permissions: read("04-Contracts/Permission-Catalogue.md"),
});

test("[AC-T-P-032-02] PendingApproval warns with Shared-Enums and exact source line", () => {
  const found = checkSource(
    "// 'PendingApproval' is only a comment\nconst status = 'PendingApproval';",
    "example.ts",
    catalogs,
  );
  assert.equal(found.length, 1);
  assert.equal(found[0].line, 2);
  assert.match(found[0].message, /Shared-Enums-and-States\.md/);
});

test("[AC-T-P-032-02] checks enums, queues, audit actions, errors and permissions", () => {
  for (const source of [
    "const status = 'teleporting';",
    "const x: RunStatus = 'active';",
    "const queue = 'm1.invented-job';",
    "const action = 'm4.run.invented';",
    "const code = 'M3_INVENTED_ERROR';",
    "@Requires('run.invented') class Example {}",
  ])
    assert.ok(checkSource(source, "example.ts", catalogs).length > 0, source);
  const valid =
    "const x: RunStatus = 'finished'; const status = 'pending_approval'; const q='m1.execute-run'; const a='m4.run.approved'; const c='PLATFORM_NOT_FOUND'; @Requires('project.view') class Example {}";
  assert.deepEqual(checkSource(valid, "example.ts", catalogs), []);
});

test("[AC-T-P-032-02] added-lines filtering ignores old defects, comments and imports", () => {
  const source =
    "import x from './PendingApproval.js';\n// 'M3_BAD'\nconst status = 'PendingApproval';\nconst status2='running';";
  assert.deepEqual(checkSource(source, "example.ts", catalogs, new Set([1, 2, 4])), []);
});

test("[AC-T-P-032-03] pinned diff inspection warns on contracts/tables and never reads env files", () => {
  const calls = [];
  const git = (args) => {
    calls.push(args);
    if (args[0] === "diff" && args.includes("--name-only"))
      return "packages/contracts/new.ts\0apps/api/src/modules/m3-monitoring/infra/tables/watchers.table.ts\0.env.js\0example.ts\0";
    if (args[0] === "show") return "const status='PendingApproval';";
    return "@@ -0,0 +1 @@\n+const status='PendingApproval';\n";
  };
  const warnings = checkChanges({ base: "a", head: "b", git, catalogs });
  assert.ok(
    warnings.some(
      (warning) =>
        warning.file === "packages/contracts/new.ts" && warning.message.includes("owner approvals"),
    ),
  );
  assert.ok(warnings.some((warning) => warning.message.includes("Shared-Tables")));
  assert.ok(calls.every((args) => !args.join(" ").includes(".env")));
  assert.ok(warnings.some((warning) => warning.file === "example.ts"));
});

test("[AC-T-P-032-03] annotation fields cannot inject a second workflow command", () => {
  const annotation = formatWarning({
    file: "a,b.ts\n::error::injected",
    line: 1,
    message: "unknown\r\n::error::injected%",
  });
  assert.equal(annotation.split("\n").length, 1);
  assert.match(annotation, /a%2Cb/);
  assert.match(annotation, /%0A/);
  assert.match(annotation, /injected%25/);
});

test("[AC-T-P-032-02] case variants warn while canonical dead-letter queue names pass", () => {
  for (const source of [
    'const code="m3_invented_error";',
    'const code="platform_not_found";',
    'const queue="M1.ExecuteRun";',
    'const action="RUN.invented";',
  ])
    assert.equal(checkSource(source, "example.ts", catalogs).length, 1, source);
  assert.deepEqual(checkSource('const queue="m1.execute-run.dead";', "example.ts", catalogs), []);
});

test("[AC-T-P-032-03] hyphenated, uppercase and nested environment paths are never opened", () => {
  const paths = [".env-production.js", ".ENV.local.js", "config/.env-test/config.ts"];
  const warnings = checkChanges({
    base: "a",
    head: "b",
    catalogs,
    git(args) {
      assert.ok(args.includes("--name-only"), "environment content must never be requested");
      return paths.join("\0") + "\0";
    },
  });
  assert.deepEqual(warnings, []);
});

test("[AC-T-P-032-03] timeouts and exhausted scan budgets are not reported as clean", () => {
  assert.throws(
    () =>
      runTicket(["ready"], {
        tickets,
        run() {
          throw new Error("timeout");
        },
      }),
    /timeout/,
  );
  assert.throws(
    () => checkChanges({ base: "a", head: "b", catalogs, deadline: 0, git: () => "example.ts\0" }),
    /budget exceeded/,
  );
});

test("[AC-T-P-032-02] added lines beginning with ++ are scanned, and deleted files are not opened", () => {
  const warnings = checkChanges({
    base: "a",
    head: "b",
    catalogs,
    git(args) {
      if (args.includes("--name-only")) return "example.ts\0deleted.ts\0";
      if (args[0] === "show") {
        assert.equal(args[1], "b:example.ts");
        return "++counter; const status = 'PendingApproval';";
      }
      return args.at(-1) === "deleted.ts"
        ? "@@ -1 +0,0 @@\n-const status='running';\n"
        : "@@ -0,0 +1 @@\n+++counter; const status='PendingApproval';\n";
    },
  });
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].file, "example.ts");
});
