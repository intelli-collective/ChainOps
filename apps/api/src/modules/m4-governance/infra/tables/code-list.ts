import { sql } from "drizzle-orm";

/** Render values from a closed contract catalogue as quoted SQL literals for a CHECK. */
export function codeList(values: readonly string[]) {
  return sql.join(
    values.map((value) => sql`${value}`.inlineParams()),
    sql`, `,
  );
}
