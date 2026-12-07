const validationCode = "PLATFORM_VALIDATION_FAILED";
const validationSummary = "Some fields need attention.";

type ValidationFeedback<Path extends string> = {
  readonly kind: "validation";
  readonly fields: ReadonlyMap<Path, readonly string[]>;
  readonly summary: readonly string[];
};

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function mapProblemFields<Path extends string>(
  problem: unknown,
  paths: readonly Path[],
): ValidationFeedback<Path> | { readonly kind: "other" } {
  if (
    !record(problem) ||
    !Object.hasOwn(problem, "status") ||
    !Object.hasOwn(problem, "code") ||
    problem["status"] !== 400 ||
    problem["code"] !== validationCode
  ) {
    return { kind: "other" };
  }

  const fields = new Map<Path, string[]>();
  const summary: string[] = [];
  const registered = new Map<string, Path>(paths.map((path) => [path, path]));
  const errors: unknown = Object.hasOwn(problem, "errors") ? problem["errors"] : undefined;
  let malformed = !Array.isArray(errors) || errors.length === 0;

  for (const item of Array.isArray(errors) ? (errors as unknown[]) : []) {
    if (
      !record(item) ||
      !Object.hasOwn(item, "path") ||
      !Object.hasOwn(item, "code") ||
      !Object.hasOwn(item, "message") ||
      typeof item["path"] !== "string" ||
      typeof item["code"] !== "string" ||
      !item["code"] ||
      typeof item["message"] !== "string" ||
      !item["message"].trim()
    ) {
      malformed = true;
      continue;
    }

    const path = item["path"] ? registered.get(item["path"]) : undefined;
    if (path === undefined) {
      summary.push(item["message"]);
      continue;
    }
    const messages = fields.get(path) ?? [];
    messages.push(item["message"]);
    fields.set(path, messages);
  }
  if (malformed) summary.push(validationSummary);

  return { kind: "validation", fields, summary };
}
