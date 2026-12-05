# Jobs, Queue and Outbox

**Purpose:** rules for background work with pg-boss, so jobs from five modules are named, sent, retried and authorized the same way, and the Neon compute budget is respected.
**Scope:** the queue wrapper, queue names, payloads, in-transaction sending (outbox), retries, dead letters, periodic work, job authorization, correlation IDs, the polling budget per DB profile. Not in scope: the binding list of queues and payloads (Phase 3 `04-Contracts/Jobs-and-Events.md`), the watcher loop (ADR-023), run execution (ADR-015).
**Read with:** ADR-008 (decisions and the Neon estimate), ADR-002 (call style), ADR-004 (Drizzle transactions), ADR-006 (connections, cold start), ADR-020 (permission service), ADR-021 (audit).

Terms: **pg-boss** = job queue stored in PostgreSQL (owned by M1). **Job** = one row of background work. **Outbox** = sending the job in the same database transaction as the business change. **Dead-letter queue** = where jobs go after their last failed retry. **Nudge** = internal call from `api` to `worker` to fetch a new job at once. **DB profile** = `DB_PROFILE=neon|standard`.

## Polling budget (summary of ADR-008 rule 8)

| Setting | `standard` (local, CI, hosted, self-host) | `neon` (team dev/demo) |
|---|---|---|
| Queue polling | 2 s (`m1.*`, `m2.*`), 5 s (others) | 86 400 s backstop + nudge + hourly aligned sweep |
| LISTEN/NOTIFY | off | off |
| supervise / monitor / queue-cache / bam / flow | 60 / 60 / 60 / 60 / 5 s | 3600 s each |
| instance heartbeat | 30 s | 3600 s |
| pg-boss cron (`schedule`) | off (worker's in-process timers) | off (worker's hourly sweep) |
| Readiness DB ping | ≤ every 10 s | ≤ every 10 min, only when called |

Neon estimate: shared dev project ≈ 47–70 CU-h/month of 100 if the worker is stopped or timers are aligned; > 100 if the worker runs 24/7 with unaligned timers, with a long-running watcher, or with `DB_PROFILE=standard` (ADR-008 table N1–N7).

---

### JOB-01 — Only M1's `QueueService` imports `pg-boss`.
✅
```ts
constructor(private readonly queue: QueueService) {}
await this.queue.sendInTx(tx, 'm5.deliver-notification', payload);
```
❌
```ts
import PgBoss from 'pg-boss';
const boss = new PgBoss(process.env.DATABASE_URL!); // second instance
```
Why: one instance per process keeps polling, connections and settings under control. — ADR-008 rules 2, 5

### JOB-02 — Queue names are `<module>.<verb-noun>`, lowercase, kebab-case after the dot.
✅
```
m1.execute-run   m2.submit-deployment   m3.start-watcher   m5.send-email
```
❌
```
sendEmail   M5_SEND_EMAIL   m2.deployment.submit   notifications
```
Why: owner and action are readable in logs at a glance. — ADR-008 rule 12

### JOB-03 — Every queue is declared in the registry `packages/contracts/src/jobs/` with owner, payload schema and options.
✅
```ts
export const m2SubmitDeployment = defineQueue({ name: 'm2.submit-deployment', owner: 'm2',
  payload: SubmitDeploymentPayload, options: { retryLimit: 0 } });
```
❌
```ts
await queue.send('m2.submit-deployment', anyObject); // queue not in the registry
```
Why: the migrate step creates queues and dead-letter queues from the registry (the app role cannot create tables); a unit test checks it. — ADR-008 rules 3, 12

### JOB-04 — Payloads hold IDs and the envelope only; no secrets, URLs or copied state.
✅
```ts
{ v: 1, correlationId, actor: { kind: 'user', userId }, orgId, projectId, attemptId }
```
❌
```ts
{ attemptId, rpcUrl: 'https://…', approved: true, privateKey: '0x…' }
```
Why: job rows and logs are readable by operators; handlers must re-read the truth. — ADR-008 rules 13, 25

### JOB-05 — A breaking payload change bumps `v` (the handler accepts both) or creates a new queue.
✅
```ts
const p = Payload.parse(job.data); // union of v1 | v2
if (p.v === 1) { … } else { … }
```
❌
```ts
// renamed `attemptId` to `deploymentAttemptId` in place
```
Why: jobs already queued must still run after a deploy. — ADR-008 rule 13

### JOB-06 — Work that must happen is sent inside the business transaction with `sendInTx(tx, …)`.
✅
```ts
await db.transaction(async (tx) => {
  await approvalsRepo.insertInTx(tx, row);
  await audit.recordInTx(tx, ctx, event);
  await queue.sendInTx(tx, 'm5.deliver-notification', payload);
});
```
❌
```ts
await approvalsRepo.insert(row);
await queue.send('m5.deliver-notification', payload); // lost if the process dies in between
```
Why: pg-boss inserts the job with our transaction, so both commit or both roll back (outbox). — ADR-008 rules 19–22

### JOB-07 — Cross-module functions that join the caller's transaction take `tx: Tx` first and end in `InTx`.
✅
```ts
recordAuditInTx(tx: Tx, ctx: CallContext, event: AuditEvent): Promise<void>
```
❌
```ts
@Transactional() recordAudit(event) // hidden transaction from async-local storage
```
Why: readers and AI agents see which calls are atomic. — ADR-008 rule 19 (IMP-C-002)

### JOB-08 — Never fire-and-forget after commit; the nudge is only a speed-up.
✅
```ts
await db.transaction(async (tx) => queue.sendInTx(tx, q, p)); // then wrapper nudges the worker
```
❌
```ts
await db.transaction(…); setTimeout(() => queue.send(q, p), 0);
```
Why: only the in-transaction row guarantees delivery. — ADR-008 rules 9, 22

### JOB-09 — Handlers are idempotent: running the same job twice gives one business effect.
✅
```ts
await queue.sendInTx(tx, 'm2.confirm-deployment', p, { singletonKey: p.attemptId });
// handler: insert … on conflict (attempt_id) do nothing
```
❌
```ts
// handler inserts a new registry row every time it runs
```
Why: pg-boss delivers at least once (NFR-008). — ADR-008 rule 23

### JOB-10 — Every handler starts with `permissions.forJob(payload)`.
✅
```ts
async handle(job) {
  const ctx = await this.permissions.forJob(job.data, 'deployment.submit');
  …
}
```
❌
```ts
async handle(job) { await this.deploy(job.data.attemptId); } // trusts enqueue-time check
```
Why: memberships and archive state may change while a job waits. — ADR-008 rule 24, ADR-020

### JOB-11 — Non-retryable failures throw `NonRetryableJobError`; everything else may retry.
✅
```ts
if (project.archived) throw new NonRetryableJobError('M5_PROJECT_ARCHIVED');
```
❌
```ts
if (project.archived) throw new Error('archived'); // retried 3 times for nothing
```
Why: validation, permission and archive failures will not fix themselves. — ADR-008 rule 17

### JOB-12 — Use the default retry policy unless the registry entry gives a written reason.
✅
```ts
options: { retryLimit: 0 } // reason: broadcast must never be blind-retried (BR-019)
```
❌
```ts
options: { retryLimit: 50, retryDelay: 0 }
```
Why: defaults = 3 retries, backoff 5 s → 300 s, expire 900 s, delete after 7 days, dead letter `<name>.dead`. — ADR-008 rules 14–16

### JOB-13 — Dead-letter queues have no handler; inspect them with `pnpm jobs:dead`.
✅
```
pnpm jobs:dead m2.confirm-deployment.dead
```
❌
```ts
queue.register('m2.confirm-deployment.dead', retryForever);
```
Why: failures must stay visible, not loop. — ADR-008 rule 18

### JOB-14 — Periodic work uses `QueueService.every(...)`; never `boss.schedule()` or `setInterval` in a module.
✅
```ts
queue.providePeriodicPayloads('m1.sweep-orphan-containers', onePayloadPerOrg);
queue.every('m1.sweep-orphan-containers', 600, handler);
```
❌
```ts
setInterval(() => sweep(), 60_000); // keeps Neon awake, runs in api too
```
Why: the wrapper aligns timers on `neon` so the database wakes once per hour. — ADR-008 rules 7, 10

### JOB-15 — Only the worker works jobs; the API only sends.
✅
```ts
// worker.ts: queue.register('m1.execute-run', runHandler)
```
❌
```ts
// main.ts (api): queue.register('m1.execute-run', runHandler)
```
Why: Docker access and the signer stay off the internet-facing API. — ADR-008 rule 4, ADR-002

### JOB-16 — Never query `pgboss.*` tables directly.
✅
```ts
await queue.getQueueStats('m1.execute-run');
```
❌
```ts
await db.execute(sql`select * from pgboss.job where state = 'failed'`);
```
Why: pg-boss owns and migrates its schema. — ADR-008 rule 1, IMP-D-025

### JOB-17 — Handlers restore the job's `correlationId` into context and pass it to child jobs.
✅
```ts
await cls.run({ correlationId: job.data.correlationId }, () => handler(job));
```
❌
```ts
const correlationId = uuidv7(); // new ID per job breaks the trace
```
Why: one ID follows push → run → approval → deploy → watcher → notification. — ADR-008 rule 26

### JOB-18 — Long jobs send heartbeats; a run job's expiry is the run limit plus 10 minutes.
✅
```ts
options: { heartbeatSeconds: 30, expireInSeconds: (20 + 10) * 60 } // hosted
```
❌
```ts
options: { expireInSeconds: 900 } // a 20-minute run would be expired mid-way
```
Why: interrupted runs are detected and reconciled, not left Running (NFR-005). — ADR-008 rules 6, 15

### JOB-19 — With `DB_PROFILE=neon`, stop the worker when nobody works, and do not leave watchers running for days.
✅
```
docker compose stop worker   # end of the team session on the shared Neon project
```
❌
```
# worker + watcher left on the shared Neon project over the holidays
```
Why: keeps the shared project within 100 CU-hours (ADR-008 N2–N4). — ADR-008 rule 11b

### JOB-20 — The app refuses `DB_PROFILE=standard` with a Neon `DATABASE_URL`.
✅
```
DB_PROFILE=neon  DATABASE_URL=postgresql://<user>:<password>@<endpoint>.neon.tech/<db>
```
❌
```
DB_PROFILE=standard  DATABASE_URL=postgresql://…neon.tech/…   # 2-second polling burns the budget
```
Why: prevents scenario N5. — ADR-008 rule 11a
