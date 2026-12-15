import { createHash } from "node:crypto";
import type { NotificationEventId, RunId } from "@chainops/contracts";

// Jobs-and-Events §4 derives one UUIDv5 from the event type and its business key, so the
// failure notice of a run has one id however often the outcome is written.
export function runFailedEventId(runId: RunId): NotificationEventId {
  const namespace = Buffer.from("6ba7b8109dad11d180b400c04fd430c8", "hex");
  const bytes = createHash("sha1").update(namespace).update(`run.failed:${runId}`).digest();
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
