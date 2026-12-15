import type { RunId } from "@chainops/contracts";
import { describe, expect, it } from "vitest";
import { runFailedEventId } from "./run-failed-event-id.js";

describe("run.failed event id", () => {
  it("[Jobs-and-Events §4] is a stable UUIDv5 per run", () => {
    const id = runFailedEventId("019ae000-0000-7000-8000-000000000001" as RunId);
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(runFailedEventId("019ae000-0000-7000-8000-000000000001" as RunId)).toBe(id);
    expect(runFailedEventId("019ae000-0000-7000-8000-000000000002" as RunId)).not.toBe(id);
  });
});
