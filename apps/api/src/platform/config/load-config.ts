// Reads and validates the process environment (ADR-009 rule 3). This folder is the only place
// that should read process.env (ADR-009 rule 4); other reads move here in a follow-up ticket.
import { configSchema, type ConfigRuntime, type RuntimeConfig } from "./config.schema.js";

/** Lists failing variable names only; values are never part of the message (CFG-03). */
export class ConfigError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(`Invalid config: ${problems.join(", ")}`);
    this.name = "ConfigError";
  }
}

type Env = Readonly<Record<string, string | undefined>>;

export function loadConfig<R extends ConfigRuntime>(
  runtime: R,
  env: Env = process.env,
): RuntimeConfig<R> {
  // An empty value (`NAME=` in .env) counts as unset, so defaults and "required" still apply.
  const values = Object.fromEntries(
    Object.entries(env).filter(([, value]) => value !== undefined && value !== ""),
  );
  const profile = values.CHAINOPS_INSTALL_PROFILE;
  if (profile !== undefined && profile !== "local" && profile !== "hosted") {
    throw new ConfigError(["CHAINOPS_INSTALL_PROFILE (invalid)"]);
  }
  // The overloads type each runtime; this call only needs the shared safeParse.
  const result = configSchema(runtime as "api", profile ?? "local").safeParse(values);
  if (!result.success) {
    // One entry per variable: the first issue Zod reports for it.
    const problems = new Map<string, string>();
    for (const issue of result.error.issues) {
      const name = issue.path.join(".");
      if (problems.has(name)) continue;
      if (issue.code === "invalid_type" && values[name] === undefined) {
        problems.set(name, `${name} (required)`);
      } else if (issue.code === "invalid_type" && issue.expected === "never") {
        problems.set(name, `${name} (not allowed)`);
      } else {
        // Custom messages are fixed texts from config.schema.ts; Zod's own texts are not shown.
        problems.set(name, `${name} (${issue.code === "custom" ? issue.message : "invalid"})`);
      }
    }
    throw new ConfigError([...problems.keys()].sort().map((name) => problems.get(name) ?? name));
  }
  return result.data as RuntimeConfig<R>;
}
