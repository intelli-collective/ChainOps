import { createHash } from "node:crypto";
import type { DeploymentAttemptId, NotificationEventId } from "@chainops/contracts";

// One `deployment.failed` per attempt: every producer of that notification derives the same
// name-based (version 5) UUID, so M5 delivers it once.
export function deploymentFailedEventId(attemptId: DeploymentAttemptId): NotificationEventId {
  const namespace = Buffer.from("6ba7b8109dad11d180b400c04fd430c8", "hex");
  const bytes = createHash("sha1")
    .update(namespace)
    .update(`deployment.failed:${attemptId}`)
    .digest();
  bytes.writeUInt8((bytes.readUInt8(6) & 0x0f) | 0x50, 6);
  bytes.writeUInt8((bytes.readUInt8(8) & 0x3f) | 0x80, 8);
  const hex = bytes.subarray(0, 16).toString("hex");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-") as NotificationEventId;
}
