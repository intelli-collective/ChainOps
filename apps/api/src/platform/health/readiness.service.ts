// Readiness from a cached database check (ADR-009 rule 13, HLT-02). The database is queried
// only when someone asks and the cached result is older than the profile's maximum age; there
// is no timer, so an idle Neon compute can suspend.
export type DbProfile = "standard" | "neon";

export const READINESS_MAX_AGE_MS: Record<DbProfile, number> = {
  standard: 10_000,
  neon: 10 * 60_000,
};

// ASSUMPTION: 5 s keeps the answer inside a Docker healthcheck timeout; the pool's cold-start
// retries (ADR-006 rule 11) continue in the background and refresh the cache when they end.
export const READINESS_CHECK_TIMEOUT_MS = 5_000;

export class ReadinessService {
  private cached?: { at: number; ok: boolean };
  private inFlight?: Promise<boolean>;
  /** A database query that outlived its timeout; reused so retries never pile up. */
  private pendingPing?: Promise<boolean>;

  constructor(
    private readonly pingDatabase: () => Promise<unknown>,
    private readonly queueRunning: () => boolean,
    private readonly profile: DbProfile,
    private readonly now: () => number = Date.now,
  ) {}

  get maxAgeMs(): number {
    return READINESS_MAX_AGE_MS[this.profile];
  }

  async isReady(): Promise<boolean> {
    const database = await this.databaseReachable();
    return database && this.queueRunning();
  }

  private async databaseReachable(): Promise<boolean> {
    if (this.cached && this.now() - this.cached.at < this.maxAgeMs) return this.cached.ok;
    // Concurrent probes share one query.
    this.inFlight ??= this.check().finally(() => {
      this.inFlight = undefined;
    });
    return this.inFlight;
  }

  private async check(): Promise<boolean> {
    const ping = (this.pendingPing ??= this.pingDatabase()
      .then(
        () => true,
        () => false,
      )
      .finally(() => {
        this.pendingPing = undefined;
      }));
    let timer: NodeJS.Timeout | undefined;
    const timedOut = new Promise<false>((resolve) => {
      timer = setTimeout(() => resolve(false), READINESS_CHECK_TIMEOUT_MS);
    });
    const ok = await Promise.race([ping, timedOut]);
    clearTimeout(timer);
    this.cached = { at: this.now(), ok };
    if (!ok) {
      // A late success refreshes the cache instead of waiting a whole max-age period.
      void ping.then((late) => {
        if (late) this.cached = { at: this.now(), ok: true };
      });
    }
    return ok;
  }
}
