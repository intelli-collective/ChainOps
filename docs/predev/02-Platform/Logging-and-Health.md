# Logging and Health

**Purpose:** rules for application logs, secret masking, correlation IDs, health endpoints and basic metrics, so every module logs the same way and health checks never burn the Neon budget.
**Scope:** platform logs of `api`, `worker`, `web`, `migrate`; health and readiness endpoints; log-based counters. Not in scope: run logs captured from untrusted containers (ADR-015, ADR-021), audit events (ADR-021, Phase 3 catalogue).
**Read with:** ADR-009 (decisions), ADR-008 (correlation, polling budget), ADR-007 (error bodies), ADR-012 (Caddy).

Terms: **Structured log** = one JSON object per line on stdout. **Redaction** = replacing a secret with `[REDACTED]`. **Liveness** = the process runs. **Readiness** = it can serve requests (database reachable). **Correlation ID** = one ID that follows a request through logs, jobs and audit.

Standard fields: `time`, `level`, `msg`, `service`, `module`, `event`, `correlationId`, `jobId`, `queue`, `orgId`, `projectId`, `runId`, `actorId`, `durationMs`, `err { type, message, stack }`.

---

### LOG-01 — Log only through the injected pino logger (`nestjs-pino`).
✅
```ts
constructor(@InjectPinoLogger(RunsService.name) private readonly log: PinoLogger) {}
this.log.info({ event: 'run.queued', runId }, 'Run queued');
```
❌
```ts
console.log('run queued', run);
```
Why: one JSON format with correlation and redaction. — ADR-009 rule 7

### LOG-02 — Every log line has a stable `event` name in dotted lowercase.
✅
```ts
this.log.warn({ event: 'job.dead_lettered', queue, jobId }, 'Job moved to dead letter');
```
❌
```ts
this.log.warn(`Job ${jobId} on ${queue} died!!!`);
```
Why: counters and searches use `event` (we have no metrics server). — ADR-009 rules 8, 15

### LOG-03 — Put data in fields, not inside the message text.
✅
```ts
this.log.info({ event: 'deployment.submitted', projectId, attemptId }, 'Deployment submitted');
```
❌
```ts
this.log.info(`Deployment ${attemptId} for project ${projectId} submitted`);
```
Why: fields are searchable and redactable. — ADR-009 rule 8

### LOG-04 — Set `module` with the module code; `service` comes from the process.
✅
```ts
LoggerModule.forFeature({ module: 'm2' })
```
❌
```ts
this.log.info({ module: 'DeploymentStuff' }, …)
```
Why: filters by `m1`…`m5|platform` must work. — ADR-009 rule 8

### LOG-05 — Never log secrets, key material, decrypted RPC URLs, tokens, cookies or build-secret values.
✅
```ts
this.log.info({ event: 'environment.updated', environmentId }, 'RPC URL changed');
```
❌
```ts
this.log.debug({ rpcUrl, privateKey }, 'signing');
```
Why: logs are shared for debugging (NFR-006, NFR-010). — ADR-009 rule 11

### LOG-06 — Rely on redaction as a safety net, not as permission to log objects with secrets.
✅
```ts
// pino redact: ['req.headers.authorization','req.headers.cookie','*.password','*.privateKey','*.rpcUrl','*.token', …]
```
❌
```ts
this.log.info({ environment }, 'loaded'); // whole entity with encrypted fields and URLs
```
Why: redaction paths cannot catch every shape. — ADR-009 rule 10

### LOG-07 — Pass errors as `err`, and log each error once, where it is handled.
✅
```ts
catch (err) { this.log.error({ event: 'webhook.failed', err }, 'Webhook handling failed'); throw toProblem(err); }
```
❌
```ts
catch (e) { this.log.error(e.message); this.log.error(JSON.stringify(e)); throw e; } // and logged again upstream
```
Why: one stack trace per failure; no duplicate noise. — ADR-009 rule 8

### LOG-08 — No request or response bodies at `info`; `debug` only, and never for auth or secret routes.
✅
```ts
this.log.debug({ event: 'http.body', path }, 'Body omitted for /auth/*');
```
❌
```ts
this.log.info({ body: req.body }, 'sign-in request');
```
Why: bodies carry passwords and secrets. — ADR-009 rule 9

### LOG-09 — Keep the request's `correlationId` in context and in every job envelope.
✅
```ts
await queue.sendInTx(tx, 'm2.confirm-deployment', { ...ids, correlationId: cls.get('correlationId') });
```
❌
```ts
await queue.sendInTx(tx, 'm2.confirm-deployment', ids); // trace lost
```
Why: one ID from push to notification (NFR-018). — ADR-008 rule 26

### LOG-10 — Run-log capture masks with the shared `StreamMasker` before writing files.
✅
```ts
masker.add(secret); storage.appendLog(runId, stage, masker.push(chunk)); // then masker.flush()
```
❌
```ts
storage.appendLog(runId, stage, chunk); // build secret echoed by user code is stored
```
Why: build secrets must be masked in run logs (NFR-006), and a value can be split across two chunks. — ADR-009 rule 10, ADR-015 rule 9.2

### HLT-01 — `/api/v1/health/live` never touches the database.
✅
```ts
@Public() @Get('health/live') live() { return { status: 'ok' }; }
```
❌
```ts
@Get('health/live') async live() { await db.execute(sql`select 1`); … }
```
Why: outside monitors call it often; on Neon that would keep compute awake. — ADR-009 rule 12

### HLT-02 — `/api/v1/health/ready` uses a cached DB status, refreshed at most every 10 s (`standard`) or 10 min (`neon`).
✅
```ts
if (Date.now() - cache.at > profileMaxAgeMs) cache = await pingDb();
return cache.ok ? { status: 'ok' } : problem503();
```
❌
```ts
setInterval(pingDb, 5_000); // periodic ping
```
Why: readiness only when someone asks; no timer queries. — ADR-009 rule 13

### HLT-03 — The worker's Docker healthcheck calls its internal `/internal/health/live`, never a public route.
✅
```yaml
healthcheck: { test: ["CMD", "node", "dist/healthcheck.js", "http://localhost:3002/internal/health/live"] }
```
❌
```yaml
ports: ["3002:3002"]   # internal port published
```
Why: port 3002 also serves the queue nudge and must stay internal. — ADR-009 rule 14, ADR-008 rule 9

### HLT-04 — Health responses reveal no versions, hostnames or error details.
✅
```json
{ "status": "ok" }
```
❌
```json
{ "status": "down", "error": "password authentication failed for user chainops at 10.0.0.5" }
```
Why: health routes are public. — ADR-009 security notes

### MET-01 — Count with log events; do not add a metrics server or `prom-client` in MVP.
✅
```ts
this.log.info({ event: 'job.completed', queue, durationMs }, 'Job completed');
```
❌
```ts
import { Counter } from 'prom-client'; // new dependency and endpoint
```
Why: Prometheus + Grafana is "later, if needed" (trigger: more than one host or uptime promises). — ADR-009 rule 15
