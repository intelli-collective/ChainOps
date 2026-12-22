// @provider m1 (queue mechanism, C-006; list owned by each queue's module)
// @consumers m1, m2, m3, m5
// Binding queue list (Jobs-and-Events.md §2, contracts.d.ts §8). Name = `<module>.<verb-noun>`;
// dead letter = `<name>.dead` (ADR-008 rule 12). 22 queues; M4 owns none.

export const QUEUE_NAME_VALUES = [
  "m1.execute-run",
  "m1.cancel-run",
  "m1.cancel-runs-for-archive",
  "m1.sweep-orphan-containers",
  "m1.generate-wallet",
  "m1.process-github-event",
  "m2.submit-deployment",
  "m2.confirm-deployment",
  "m2.sync-registry",
  "m2.reconcile-deployment",
  "m2.check-local-reset",
  "m3.init-watcher",
  "m3.start-watcher",
  "m3.stop-watcher",
  "m3.recover-watchers",
  "m3.pause-watchers-for-archive",
  "m3.resume-watchers-for-restore",
  "m3.backfill-subscription",
  "m5.deliver-notification",
  "m5.send-email",
  "m5.cleanup-idempotency-keys",
  "m5.cleanup-sessions",
] as const;
/** Equal to `keyof QueuePayloads` (checked in queue-names.spec.ts). */
export type QueueName = (typeof QUEUE_NAME_VALUES)[number];
export type DeadLetterQueueName = `${QueueName}.dead`;

export const MODULE_PREFIX_VALUES = ["m1", "m2", "m3", "m4", "m5", "platform"] as const;
export type ModulePrefix = (typeof MODULE_PREFIX_VALUES)[number];

/** Dead-letter queue name of a queue (ADR-008 rule 12). */
export function deadLetterOf<Q extends QueueName>(queue: Q): `${Q}.dead` {
  return `${queue}.dead`;
}
