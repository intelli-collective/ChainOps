import { createHash } from "node:crypto";
import type { NotificationEventId, RunId } from "@chainops/contracts";

type RunNotificationType = "run.awaiting_approval" | "run.approved" | "run.rejected";

// Jobs-and-Events §4 derives one UUIDv5 from the event type and its business key.
export function runNotificationEventId(
  type: RunNotificationType,
  runId: RunId,
): NotificationEventId {
  const namespace = Buffer.from("6ba7b8109dad11d180b400c04fd430c8", "hex");
  const bytes = createHash("sha1").update(namespace).update(`${type}:${runId}`).digest();
  const version = bytes.readUInt8(6);
  const variant = bytes.readUInt8(8);
  bytes.writeUInt8((version & 0x0f) | 0x50, 6);
  bytes.writeUInt8((variant & 0x3f) | 0x80, 8);
  const hex = bytes.subarray(0, 16).toString("hex");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-") as NotificationEventId;
}
