import { sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

// Unicode White_Space code points, explicit so behavior is independent of database locale.
const whitespace = sql`U&'\\0009\\000A\\000B\\000C\\000D\\0020\\0085\\00A0\\1680\\2000\\2001\\2002\\2003\\2004\\2005\\2006\\2007\\2008\\2009\\200A\\2028\\2029\\202F\\205F\\3000'`;

export function nonblankText(column: AnyPgColumn) {
  return sql`btrim(${column}, ${whitespace}) <> ''`;
}
