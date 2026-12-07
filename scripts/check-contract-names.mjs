import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import process from "node:process";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const enumsPath = "docs/predev/03-Shared-Data/Shared-Enums-and-States.md";
const contractsPath = "docs/predev/04-Contracts/contracts.d.ts";
const jobsPath = "docs/predev/04-Contracts/Jobs-and-Events.md";
const errorsPath = "docs/predev/04-Contracts/Error-Codes.md";
const permissionsPath = "docs/predev/04-Contracts/Permission-Catalogue.md";

function tableCodes(text) {
  return [...text.matchAll(/^\|\s*(?:\d+\s*\|\s*)?`([^`]+)`[^|\n]*\|/gm)].map((match) => match[1]);
}

export function buildCatalogs({ enums, contracts, jobs, errors, permissions }) {
  const states = new Set(tableCodes(enums).filter((value) => /^[a-z0-9_]+$/.test(value)));
  const names = new Set(tableCodes(jobs));
  // Jobs-and-Events: each queue's dead-letter name is <queue>.dead.
  for (const name of [...names]) {
    if (/^(m[1-5]|platform)\.[a-z][a-z0-9-]*$/.test(name)) names.add(`${name}.dead`);
  }
  const codes = new Set(tableCodes(errors));
  const actions = new Set(tableCodes(permissions));
  const aliases = new Map();
  const ast = ts.createSourceFile(contractsPath, contracts, ts.ScriptTarget.Latest, true);
  for (const node of ast.statements) {
    if (!ts.isTypeAliasDeclaration(node)) continue;
    const values = new Set();
    const collect = (child) => {
      if (ts.isLiteralTypeNode(child) && ts.isStringLiteral(child.literal))
        values.add(child.literal.text);
      else if (ts.isUnionTypeNode(child)) child.types.forEach(collect);
    };
    collect(node.type);
    if (values.size) aliases.set(node.name.text, values);
  }
  // System component names use the same dotted spelling, but are not queues/audit actions.
  for (const name of aliases.get("SystemComponent") ?? []) names.add(name);
  if (!states.size || !names.size || !codes.size || !actions.size)
    throw new Error("Rule-0 catalogues are empty or unreadable");
  return { states, names, codes, actions, aliases };
}

const snake = (value) => value.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
const stateField = /^(?:status|state|outcome|trigger|\w+(?:Status|State|Outcome))$/;
function fieldName(node) {
  if (ts.isIdentifier(node) || ts.isStringLiteral(node)) return node.text;
  if (ts.isPropertyAccessExpression(node)) return node.name.text;
  return "";
}

/** ASSUMPTION: status/state-like fields represent shared states; private/UI values
 * may need manual review. This heuristic does not replace TypeScript or owner approval. */
export function checkSource(source, file, catalogs, addedLines) {
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const warnings = [];
  function visit(node) {
    if (ts.isStringLiteralLike(node)) {
      const value = node.text;
      const line = ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1;
      const parent = node.parent;
      const isImport = ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent);
      if (!isImport && (!addedLines || addedLines.has(line))) {
        let reference;
        if (/^(PLATFORM|M[1-5])_[A-Z0-9_]+$/i.test(value) && !catalogs.codes.has(value))
          reference = errorsPath;
        else if (/^(m[1-5]|platform)\.[a-z][\w.-]*$/i.test(value) && !catalogs.names.has(value))
          reference = jobsPath;
        else if (
          /^(?:org|project|account|run|pipeline|buildVariable|environment|wallet|deployment|watcher|alert|approval|policy|system)\.[\w.]+$/i.test(
            value,
          ) &&
          !catalogs.actions.has(value)
        )
          reference = permissionsPath;
        else {
          let field = "";
          if (ts.isPropertyAssignment(parent) && parent.initializer === node)
            field = fieldName(parent.name);
          if (ts.isVariableDeclaration(parent) && parent.initializer === node)
            field = fieldName(parent.name);
          if (ts.isBinaryExpression(parent))
            field = fieldName(parent.left === node ? parent.right : parent.left);
          const typeName =
            ts.isVariableDeclaration(parent) && parent.type && ts.isTypeReferenceNode(parent.type)
              ? parent.type.typeName.getText(ast)
              : "";
          const typedValues = catalogs.aliases.get(typeName);
          if (typedValues && !typedValues.has(value)) reference = contractsPath;
          else if (
            (stateField.test(field) && !catalogs.states.has(value)) ||
            (value !== snake(value) && catalogs.states.has(snake(value)))
          )
            reference = enumsPath;
          if (
            ts.isCallExpression(parent) &&
            fieldName(parent.expression) === "Requires" &&
            !catalogs.actions.has(value)
          )
            reference = permissionsPath;
        }
        if (reference)
          warnings.push({ file, line, message: `Unrecognised Rule-0 literal; check ${reference}` });
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return warnings;
}

export function formatWarning({ file, line, message }) {
  const escape = (value) =>
    String(value).replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
  const property = (value) => escape(value).replaceAll(",", "%2C").replaceAll(":", "%3A");
  return `::warning file=${property(file)},line=${line},title=Rule-0 review::${escape(message)}`;
}

export function checkChanges({ base, head, git, catalogs, deadline = performance.now() + 25_000 }) {
  const warnings = [];
  const files = git([
    "diff",
    "--no-ext-diff",
    "--no-textconv",
    "--no-renames",
    "--name-only",
    "-z",
    base,
    head,
  ])
    .split("\0")
    .filter(Boolean);
  for (const file of files) {
    if (performance.now() > deadline)
      throw new Error("Name-check time budget exceeded; results incomplete");
    if (
      file.startsWith("packages/contracts/") ||
      /^apps\/api\/src\/.*\/tables\/.*\.table\.ts$/.test(file) ||
      /^docs\/predev\/(03-Shared-Data|04-Contracts)\//.test(file)
    ) {
      warnings.push({
        file,
        line: 1,
        message:
          "Contract/shared schema catalogue changed; confirm ticket scope and owner approvals (Shared-Tables.md / AGENTS.md R4)",
      });
    }
    // Never open environment/secret files, including a misleading .env.js filename.
    if (/(^|\/)\.env[^/]*(?:\/|$)/i.test(file) || !/\.(?:[cm]?js|tsx?)$/.test(file)) continue;
    const diff = git([
      "diff",
      "--no-ext-diff",
      "--no-textconv",
      "--unified=0",
      base,
      head,
      "--",
      file,
    ]);
    const lines = new Set();
    let line = 0;
    for (const text of diff.split("\n")) {
      const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(text);
      if (hunk) line = Number(hunk[1]);
      else if (line > 0 && text.startsWith("+")) lines.add(line++);
    }
    if (!lines.size) continue; // Deleted files have no new source to inspect.
    const source = git(["show", `${head}:${file}`]);
    if (source.length > 1_000_000)
      warnings.push({
        file,
        line: 1,
        message: "Source exceeds advisory scan size limit; manual Rule-0 review required",
      });
    else warnings.push(...checkSource(source, file, catalogs, lines));
  }
  return warnings;
}

export function runCheck(args) {
  const deadline = performance.now() + 27_000;
  let base = process.env["BASE_SHA"] ?? "origin/main";
  let head = process.env["HEAD_SHA"] ?? "HEAD";
  for (let i = 0; i < args.length; i += 2) {
    if (!args[i + 1] || !["--base", "--head"].includes(args[i]))
      throw new Error("Usage: check-contract-names.mjs [--base <ref>] [--head <ref>]");
    if (args[i] === "--base") base = args[i + 1];
    else head = args[i + 1];
  }
  const git = (args) => {
    const remaining = Math.floor(deadline - performance.now());
    if (remaining <= 0) throw new Error("Time budget exceeded");
    return execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      timeout: Math.min(5_000, remaining),
      maxBuffer: 20 * 1024 * 1024,
      windowsHide: true,
    });
  };
  for (const ref of [base, head])
    if (!/^[\w][\w./-]*$/.test(ref)) throw new Error("Invalid git reference");
  // Resolve immutable revisions before inspecting the diff.
  base = git(["rev-parse", "--verify", `${base}^{commit}`]).trim();
  head = git(["rev-parse", "--verify", `${head}^{commit}`]).trim();
  const read = (path) => git(["show", `${base}:${path}`]);
  const catalogs = buildCatalogs({
    enums: read(enumsPath),
    contracts: read(contractsPath),
    jobs: read(jobsPath),
    errors: read(errorsPath),
    permissions: read(permissionsPath),
  });
  return checkChanges({ base, head, git, catalogs, deadline });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const warnings = runCheck(process.argv.slice(2));
    for (const warning of warnings) process.stdout.write(`${formatWarning(warning)}\n`);
    process.stdout.write(`Rule-0 advisory check: ${warnings.length} warning(s).\n`);
  } catch {
    process.stderr.write(
      "Rule-0 check incomplete; verify refs, git access and catalogue availability.\n",
    );
    process.exitCode = 1;
  }
}
