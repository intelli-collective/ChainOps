const databaseUrl = /postgres(?:ql)?:\/\/[^\s"']+/gi;

// One safe line for a start-up or migration failure: the root cause's name, code and message.
// Other error properties are left out, and database URLs are removed (LOG-05).
export function describeError(error: unknown): string {
  let cause = error;
  while (cause instanceof Error && cause.cause instanceof Error) cause = cause.cause;
  if (!(cause instanceof Error)) return "unknown error";
  const { code } = cause as Error & { code?: unknown };
  const label = typeof code === "string" ? `${cause.name} ${code}` : cause.name;
  return `${label}: ${cause.message.replace(databaseUrl, "<database-url>")}`;
}
