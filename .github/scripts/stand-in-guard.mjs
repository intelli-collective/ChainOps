// Fails when app code holds a TEMP-STAND-IN stub that is not on the allow-list (#194, #281).
// The check is per method, so a stub inside an otherwise real service is caught too.
// Limit: it finds `notReady(...)` calls and TEMP-STAND-IN messages, not an unmarked fake.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

/* global console */

const allowListPath = ".github/stand-in-allow-list.json";
const comment = /^\s*(\/\/|\/\*|\*)/;
const helper = /function notReady\b|TEMP-STAND-IN: M\d \$\{facade\}\.\$\{method\}/;
const call = /\bnotReady(?:<[^<>]*>)?\(\s*"(\w+)",\s*\[([^\]]*)\]/g;
const message = /TEMP-STAND-IN: (M\d) (\w+)\.(\w+)/g;

/** Every production .ts and .tsx file under apps/<name>/src and packages/<name>/src. */
export function readSources(root) {
  return ["apps", "packages"].flatMap((group) =>
    readdirSync(join(root, group)).flatMap((name) => {
      const src = `${group}/${name}/src`;
      let entries;
      try {
        entries = readdirSync(join(root, src), { recursive: true });
      } catch (error) {
        if (error.code === "ENOENT") return [];
        throw error;
      }
      return entries
        .filter((entry) => /\.tsx?$/.test(entry) && !/\.(spec|test)\.tsx?$/.test(entry))
        .map((entry) => {
          const path = `${src}/${entry}`;
          return { path, text: readFileSync(join(root, path), "utf8") };
        });
    }),
  );
}

export function readAllowList(root) {
  return JSON.parse(readFileSync(join(root, allowListPath), "utf8"));
}

/** Returns one line per problem; an empty list means the check passes. */
export function checkStandIns(sources, allowList) {
  const errors = [];
  const found = new Map();
  for (const { path, text } of sources) {
    let code = text
      .split("\n")
      .filter((line) => !comment.test(line) && !helper.test(line))
      .join("\n");
    const module = /modules\/(m\d)-/.exec(path)?.[1].toUpperCase();
    code = code.replace(call, (match, facade, methods) => {
      const names = [...methods.matchAll(/"(\w+)"/g)].map((name) => name[1]);
      if (!module || names.length === 0) return match;
      for (const name of names) found.set(`${module} ${facade}.${name}`, path);
      return "";
    });
    code = code.replace(message, (match, owner, facade, method) => {
      found.set(`${owner} ${facade}.${method}`, path);
      return "";
    });
    if (/TEMP-STAND-IN|\bnotReady(?:<[^<>]*>)?\(|\bnotReady as\b/.test(code)) {
      errors.push(`${path}: a stand-in here cannot be read by the guard`);
    }
  }

  const allowed = new Set(allowList.map((entry) => entry.stub));
  for (const [stub, path] of found) {
    if (!allowed.has(stub)) errors.push(`${path}: ${stub} is not on the allow-list`);
  }
  for (const stub of allowed) {
    if (!found.has(stub))
      errors.push(`${stub} has no stub any more: remove it from the allow-list`);
  }
  return errors;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = process.cwd();
  const errors = checkStandIns(readSources(root), readAllowList(root));
  for (const error of errors) console.error(`::error title=stand-in-guard::${error}`);
  if (errors.length > 0) process.exit(1);
  console.log("stand-in-guard: every remaining stand-in is on the allow-list");
}
