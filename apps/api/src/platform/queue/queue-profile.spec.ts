import { QUEUE_NAME_VALUES, QUEUE_PAYLOAD_SCHEMAS, deadLetterOf } from "@chainops/contracts";
import { afterEach, expect, it, vi } from "vitest";
import { pollSeconds, queueTimers, readQueueProfile } from "./queue-profile.js";
import { deadLetterRetries, queueRegistry } from "./queue-registry.js";

afterEach(() => vi.unstubAllEnvs());

it("[JOB-03] has a definition and payload schema for every primary queue", () => {
  const registry = queueRegistry(30);
  expect(registry.map(({ name }) => name)).toEqual(QUEUE_NAME_VALUES);
  for (const entry of registry) {
    expect(QUEUE_PAYLOAD_SCHEMAS[entry.name]).toBeDefined();
    expect(entry.name.startsWith(`${entry.owner}.`)).toBe(true);
    expect(entry.deadLetter).toBe(deadLetterOf(entry.name));
  }
  expect(registry.find(({ name }) => name === "m2.submit-deployment")).toMatchObject({
    policy: "key_strict_fifo",
    retryLimit: 0,
    heartbeatSeconds: 30,
  });
  expect(deadLetterRetries("m2.submit-deployment").retryLimit).toBeGreaterThan(0);
  expect(deadLetterRetries("m5.send-email")).toEqual({ retryLimit: 0 });
  expect(registry.find(({ name }) => name === "m1.execute-run")).toMatchObject({
    expireInSeconds: 2_400,
    heartbeatSeconds: 30,
  });
});

it("[ADR-008 rule 8] keeps the standard and Neon polling budgets separate", () => {
  vi.stubEnv("CHAINOPS_QUEUE_BACKSTOP_POLL_SECONDS", undefined);
  expect(pollSeconds("m2.submit-deployment", "standard")).toBe(2);
  expect(pollSeconds("m5.send-email", "standard")).toBe(5);
  expect(pollSeconds("m2.submit-deployment", "neon")).toBe(86_400);
  expect(queueTimers("neon").instanceHeartbeatSeconds).toBe(3_600);
  vi.stubEnv("CHAINOPS_QUEUE_BACKSTOP_POLL_SECONDS", "7");
  expect(pollSeconds("m5.send-email", "neon")).toBe(7);
});

it("[JOB-20] refuses the standard profile against a Neon host", () => {
  expect(() => readQueueProfile("postgresql://example.neon.tech/db", "standard")).toThrow(
    "Neon connections require DB_PROFILE=neon",
  );
  expect(readQueueProfile("postgresql://example.neon.tech/db", "neon")).toBe("neon");
});
