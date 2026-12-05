# SP-04a result — pg-boss on Compose PostgreSQL 18

Ticket #75 · 5 December 2026 · **PASS with a cron startup caveat.** The migrator owns the schema and provisions the queues. The app can produce and work jobs without DDL privileges. With built-in cron enabled, pg-boss also needs permission to attempt an insert into its internal queue registry.

## Setup

Disposable Docker Compose project using `postgres:18-alpine` (PostgreSQL 18.7), Node 24.23.0, pg-boss 12.40.1, pg 8.23.1, and Drizzle 0.45.4. Applied both #87 migrations from `main` at `feed5b2c23eeb401e54fde077165e1b9bfde1749`. The local fixture provisioned roles and database privileges per the Configuration List. The Compose service was limited to this spike.

## Results

| Check | Observed |
| --- | --- |
| Install and create queues as `chainops_migrator` | The migrator owned `pgboss` and created the 21 registered queues, 21 corresponding `.dead` queues and pg-boss's internal cron queue. Installation plus queue provisioning took 413 ms in the cron-enabled run. |
| Run API producer and worker as `chainops_app` | Both used `migrate: false` and `createSchema: false`. The producer used `schedule: false` and `supervise: false`. The worker used `schedule: true` and `supervise: true`. |
| Send and work all registry queues | 21/21 primary jobs completed with the published dotted and hyphenated names. With retries disabled for the test job, a deliberate failure routed to `m1.execute-run.dead`, where it was fetched and acknowledged by the probe. The batch, dead-letter check, and explicit supervision took 1,178 ms with a 0.5 s polling interval. |
| Cron startup and schedule access | A restrictive probe without `EXECUTE` on `create_queue` failed with SQLSTATE 42501 in `Timekeeper.start`. With the grants below and the internal queue pre-created, startup left all 43 queue names and the internal row's `xmin` unchanged. The worker could register, read, and remove a schedule. |
| DDL and migration limits | SQLSTATE 42501 denied creating a pg-boss table, creating a temporary table, truncating the registry, calling `delete_queue`, and writing the schema version column. |
| SIGTERM during active work | Sent an actual signal to a child worker after its handler began. It completed the job, persisted `completed`, and exited 0 about 1.32 s after the signal with `stop({ graceful: true, timeout: 30000 })`. No background pg-boss errors were observed in the successful run. |
| Runtime without built-in cron | With `schedule: false`, the suite completed the same 21 jobs, dead-letter probe, and SIGTERM check after withholding registry `INSERT` and `create_queue` execution. Schedule execution was outside this variant. |

The dead-letter fetch was a scratch assertion. Production dead-letter queues have no registered handler. This spike did not test Neon (SP-04b), in-place pg-boss upgrades, or jobs that outlive the shutdown deadline.

## Grants verified for #99

Run as `chainops_migrator` after pg-boss schema installation and queue provisioning. This is the exact grant set used in the passing cron-enabled run. Keep #87's database-level role prerequisites in Compose bootstrap (#86).

```sql
GRANT USAGE ON SCHEMA pgboss TO chainops_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA pgboss TO chainops_app;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA pgboss FROM PUBLIC;
GRANT EXECUTE ON FUNCTION pgboss.job_now(), pgboss.create_queue(text, jsonb) TO chainops_app;
REVOKE DELETE ON pgboss.queue FROM chainops_app;
REVOKE INSERT, UPDATE, DELETE ON pgboss.version FROM chainops_app;
GRANT UPDATE (cron_on, bam_on, flow_on, reindex_on, monitor_backoff_on)
  ON pgboss.version TO chainops_app;
```

The worker's built-in scheduler calls `createQueue("__pgboss__send-it")` on startup. The function runs as its caller and attempts `INSERT … ON CONFLICT DO NOTHING` even if the migrator already created the row. An app role with these cron grants can also authorize a non-partitioned queue insert. Pre-creating the internal queue makes the tested startup attempt a no-op. With cron disabled, the verified narrower grant set omits `create_queue` execution and revokes registry `INSERT` as well.

**Lead decision for #99:** confirm whether to keep built-in cron with the tested registry insert privilege, or use `schedule: false` with application-owned periodic work. Keep migrations and registered queue provisioning in the migrator in either case. No grants or production code changed in this spike.
