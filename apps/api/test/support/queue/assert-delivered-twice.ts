import type { QueueName, m1 } from "@chainops/contracts";
import { expect } from "vitest";

export async function assertDeliveredTwice<Q extends QueueName, Effect>(
  handle: (job: m1.JobContext<Q>) => Promise<void>,
  job: m1.JobContext<Q>,
  readEffect: () => Promise<Effect>,
): Promise<void> {
  const before = await readEffect();
  await handle(job);
  const first = await readEffect();
  expect(first).not.toEqual(before);
  await handle({ ...job, retryCount: job.retryCount + 1 });
  expect(await readEffect()).toEqual(first);
}
