// @provider platform (lead, packages/contracts)
// @consumers m1, m2, m3, m4, m5, web
// Pagination (contracts.d.ts §17; ADR-007 rule 10).

/** Cursor page (ADR-007 rule 10). */
export interface Page<T> {
  readonly items: ReadonlyArray<T>;
  readonly nextCursor: string | null;
  readonly totalCount?: number;
}
