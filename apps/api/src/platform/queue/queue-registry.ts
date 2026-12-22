import {
  MODULE_PREFIX_VALUES,
  QUEUE_NAME_VALUES,
  deadLetterOf,
  type ModulePrefix,
  type QueueName,
  type m1,
} from "@chainops/contracts";

const defaults = {
  policy: "standard",
  retryLimit: 3,
  retryDelaySeconds: 5,
  retryDelayMaxSeconds: 300,
  retryBackoff: true,
  expireInSeconds: 900,
  deleteAfterSeconds: 7 * 24 * 60 * 60,
} as const;

type Overrides = Partial<Omit<m1.QueueDefinition, "name" | "owner" | "deadLetter">>;

const overrides: Partial<Record<QueueName, Overrides>> = {
  "m1.sweep-orphan-containers": { retryLimit: 0, overrideReason: "Next sweep retries" },
  "m2.submit-deployment": {
    policy: "key_strict_fifo",
    retryLimit: 0,
    // A dead worker is noticed in about a minute, so recovery does not wait for the expiry.
    heartbeatSeconds: 30,
    overrideReason: "A possible broadcast must never be retried blindly (BR-019)",
  },
  "m2.reconcile-deployment": {
    // ASSUMPTION: use the proposed cap in Jobs-and-Events §2.2 until LATER-M2-001 sets it.
    retryDelayMaxSeconds: 3_600,
    overrideReason: "Allow more time for ambiguous transactions to settle",
  },
  "m3.recover-watchers": { retryLimit: 0, overrideReason: "Next recovery sweep retries" },
  "m3.backfill-subscription": {
    expireInSeconds: 3_600,
    overrideReason: "A full historical re-scan can take longer than the default window",
  },
  "m5.cleanup-idempotency-keys": { retryLimit: 0, overrideReason: "Next cleanup retries" },
  "m5.cleanup-sessions": { retryLimit: 0, overrideReason: "Next cleanup retries" },
};

/** Retries for dead letters that have a handler. Every other dead letter is kept, never retried. */
export function deadLetterRetries(queue: QueueName) {
  // Recovery only re-sends stored bytes, so it is safe to repeat (ADR-025 rule 4.3).
  return queue === "m2.submit-deployment"
    ? { retryLimit: 20, retryDelay: 5, retryBackoff: true, retryDelayMax: 300 }
    : { retryLimit: 0 };
}

function queueOwner(queue: QueueName): ModulePrefix {
  const owner = MODULE_PREFIX_VALUES.find((module) => queue.startsWith(`${module}.`));
  if (!owner) throw new Error(`Queue has no module owner: ${queue}`);
  return owner;
}

export function queueRegistry(runTimeoutMinutes: number): readonly m1.QueueDefinition[] {
  return QUEUE_NAME_VALUES.map((name) => ({
    ...defaults,
    ...overrides[name],
    ...(name === "m1.execute-run" && {
      expireInSeconds: (runTimeoutMinutes + 10) * 60,
      heartbeatSeconds: 30,
      overrideReason: "Job lives through the run timeout and cleanup margin",
    }),
    name,
    owner: queueOwner(name),
    deadLetter: deadLetterOf(name),
  }));
}
