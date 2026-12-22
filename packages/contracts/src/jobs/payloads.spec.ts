// @provider m1 (queue mechanism, C-006)
// @consumers tests only
import { describe, expect, expectTypeOf, it } from "vitest";
import type { z } from "zod";
import type { QueueName } from "./queue-names.js";
import { deadLetterOf, QUEUE_NAME_VALUES } from "./queue-names.js";
import type { QueuePayloads } from "./payloads.js";
import { jobEnvelope, QUEUE_PAYLOAD_SCHEMAS } from "./payloads.js";

const ID = (n: number) => `01936f3e-8b7a-7cc4-9d2e-${n.toString(16).padStart(12, "0")}`;
const env = {
  v: 1,
  correlationId: ID(1),
  actor: { kind: "system", component: "m2.registry-sync" },
  orgId: ID(2),
} as const;
const inProject = { ...env, projectId: ID(3) };
const attempt = { ...inProject, deploymentAttemptId: ID(4) };
const sweepAt = "2027-01-15T09:30:12.345Z";
const omit = (o: Record<string, unknown>, key: string) =>
  Object.fromEntries(Object.entries(o).filter(([k]) => k !== key));

/** One valid payload per queue (Jobs-and-Events §2 fields). */
const VALID: { [Q in QueueName]: Record<string, unknown> } = {
  "m1.execute-run": { ...inProject, runId: ID(5) },
  "m1.cancel-run": { ...inProject, runId: ID(5), reason: "user" },
  "m1.cancel-runs-for-archive": { ...inProject, archiveOperationId: ID(6) },
  "m1.sweep-orphan-containers": { ...env, sweepAt },
  "m1.generate-wallet": {
    ...inProject,
    environmentId: ID(7),
    walletGeneration: 1,
    cause: "key_replaced",
  },
  "m1.process-github-event": { ...env, webhookDeliveryId: ID(8) },
  "m2.submit-deployment": { ...attempt, requestedByUserId: ID(9) },
  "m2.confirm-deployment": attempt,
  "m2.sync-registry": attempt,
  "m2.reconcile-deployment": attempt,
  "m2.check-local-reset": { ...inProject, environmentId: ID(7), observedHead: "41" },
  "m3.init-watcher": {
    ...attempt,
    registryEntryId: ID(10),
    environmentId: ID(7),
    chainId: 31337,
    contractAddress: "0x5FbDB2315678afecb367f032d93F642f64180aa3",
    artifactId: ID(11),
    deployBlockNumber: "42",
  },
  "m3.start-watcher": { ...inProject, watcherId: ID(12), cause: "manual_add" },
  "m3.stop-watcher": { ...inProject, registryEntryId: ID(10), reason: "superseded" },
  "m3.recover-watchers": { ...env, sweepAt },
  "m3.pause-watchers-for-archive": { ...inProject, archiveOperationId: ID(6) },
  "m3.resume-watchers-for-restore": { ...inProject, restoreOperationId: ID(6) },
  "m3.backfill-subscription": {
    ...inProject,
    watcherId: ID(12),
    eventSignature: "Transfer(address,address,uint256)",
  },
  "m5.deliver-notification": {
    ...inProject,
    eventId: "2ed6657d-e927-568b-95e1-2665a8aea6a2",
    type: "deployment.failed",
    resource: { type: "deployment", id: ID(4) },
    hints: { deployerUserId: ID(9), authorUserId: null },
    display: { title: "Deployment failed", body: "Token on Sepolia" },
    link: "/orgs/acme/projects/x/deployments/y",
    data: {
      deploymentAttemptId: ID(4),
      runId: ID(5),
      environmentId: ID(7),
      network: "sepolia",
      contractName: "Token",
      failureReason: "blocked_before_signing",
      detailCode: "INSUFFICIENT_BALANCE",
    },
  },
  "m5.send-email": { ...env, emailKind: "invitation", subjectId: ID(13), requestId: ID(14) },
  "m5.cleanup-idempotency-keys": { ...env, sweepAt },
  "m5.cleanup-sessions": { ...env, sweepAt },
};

describe("queue payload schemas (Jobs-and-Events §2, ADR-008 rule 13)", () => {
  it.each(QUEUE_NAME_VALUES)("[AC-T-P-005-01] %s accepts its documented payload", (q) => {
    expect(QUEUE_PAYLOAD_SCHEMAS[q].safeParse(VALID[q]).error).toBeUndefined();
  });

  it.each(QUEUE_NAME_VALUES)("[AC-T-P-005-02] %s rejects unknown keys (BE-32)", (q) => {
    expect(QUEUE_PAYLOAD_SCHEMAS[q].safeParse({ ...VALID[q], extra: 1 }).success).toBe(false);
  });

  it.each(QUEUE_NAME_VALUES)(
    "[AC-T-P-005-02] %s rejects a missing or wrong envelope version",
    (q) => {
      const noVersion = omit(VALID[q], "v");
      expect(QUEUE_PAYLOAD_SCHEMAS[q].safeParse(noVersion).success).toBe(false);
      expect(QUEUE_PAYLOAD_SCHEMAS[q].safeParse({ ...VALID[q], v: 2 }).success).toBe(false);
    },
  );

  it("[AC-T-P-005-02] project-scoped queues require projectId", () => {
    const noProject = omit(VALID["m2.submit-deployment"], "projectId");
    expect(QUEUE_PAYLOAD_SCHEMAS["m2.submit-deployment"].safeParse(noProject).success).toBe(false);
  });

  it("[AC-T-P-005-02] addresses are lowercased and block numbers stay strings", () => {
    const p = QUEUE_PAYLOAD_SCHEMAS["m3.init-watcher"].parse(VALID["m3.init-watcher"]);
    expect(p.contractAddress).toBe("0x5fbdb2315678afecb367f032d93f642f64180aa3");
    expect(p.deployBlockNumber).toBe("42");
    expect(
      QUEUE_PAYLOAD_SCHEMAS["m3.init-watcher"].safeParse({
        ...VALID["m3.init-watcher"],
        deployBlockNumber: 42,
      }).success,
    ).toBe(false);
    expect(
      QUEUE_PAYLOAD_SCHEMAS["m3.init-watcher"].safeParse({
        ...VALID["m3.init-watcher"],
        chainId: 1,
      }).success,
    ).toBe(false);
  });

  it("[AC-T-P-005-02] m3.stop-watcher needs exactly one of watcherId / registryEntryId", () => {
    const s = QUEUE_PAYLOAD_SCHEMAS["m3.stop-watcher"];
    expect(s.safeParse({ ...inProject, watcherId: ID(12), reason: "user" }).success).toBe(true);
    expect(s.safeParse({ ...inProject, reason: "user" }).success).toBe(false);
    expect(
      s.safeParse({ ...inProject, watcherId: ID(12), registryEntryId: ID(10), reason: "user" })
        .success,
    ).toBe(false);
    expect(
      s.safeParse({ ...inProject, watcherId: ID(12), reason: "project_archived" }).success,
    ).toBe(false);
  });

  it("[AC-T-P-005-02] m5.deliver-notification data must match its own type", () => {
    const s = QUEUE_PAYLOAD_SCHEMAS["m5.deliver-notification"];
    const base = VALID["m5.deliver-notification"];
    expect(s.safeParse({ ...base, type: "deployment.confirmed" }).success).toBe(false);
    expect(s.safeParse({ ...base, link: "https://evil.example/x" }).success).toBe(false);
    expect(s.safeParse({ ...base, resource: { type: "artifact", id: "x" } }).success).toBe(false);
  });

  it("[AC-T-P-005-02] the bare envelope rejects an actor built from client-style fields", () => {
    expect(jobEnvelope.safeParse(env).success).toBe(true);
    expect(
      jobEnvelope.safeParse({ ...env, actor: { kind: "user", userId: ID(9), role: "pm" } }).success,
    ).toBe(false);
  });

  it("[AC-T-P-005-01] dead-letter names are <name>.dead", () => {
    expect(deadLetterOf("m2.submit-deployment")).toBe("m2.submit-deployment.dead");
  });

  it("[AC-T-P-005-01] schema outputs and contracts.d.ts payload types agree both ways", () => {
    type Out<Q extends QueueName> = z.output<(typeof QUEUE_PAYLOAD_SCHEMAS)[Q]>;
    type Extends<A, B> = [A] extends [B] ? true : false;
    type DocToSchema = { [Q in QueueName]: Extends<QueuePayloads[Q], Out<Q>> }[QueueName];
    type SchemaToDoc = { [Q in QueueName]: Extends<Out<Q>, QueuePayloads[Q]> }[QueueName];
    expectTypeOf<keyof QueuePayloads>().toEqualTypeOf<QueueName>();
    expectTypeOf<DocToSchema>().toEqualTypeOf<true>();
    expectTypeOf<SchemaToDoc>().toEqualTypeOf<true>();
  });
});
