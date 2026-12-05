import type { QueueName } from "@chainops/contracts";

export async function requestQueueNudge(queue: QueueName): Promise<void> {
  const url = new URL(
    "/internal/queue/nudge",
    process.env.CHAINOPS_WORKER_INTERNAL_URL ?? "http://worker:3002",
  );
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ queue }),
    redirect: "error",
    signal: AbortSignal.timeout(750),
  });
  await response.body?.cancel();
  if (!response.ok) throw new Error("Worker did not accept the queue notification");
}
