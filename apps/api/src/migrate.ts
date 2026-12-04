// Stub: Drizzle migrations arrive with T-P-008 (ADR-006 rule 8).
export function migrate(log: (message: string) => void = console.log): void {
  log("migrate: nothing to do yet (stub until T-P-008)");
}

if (import.meta.main) {
  migrate();
}
