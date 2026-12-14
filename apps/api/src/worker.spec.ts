import { EventEmitter } from "node:events";
import { afterEach, describe, expect, it, vi } from "vitest";
import { startWorker } from "./worker.js";
import { DatabaseService } from "./platform/db/database.service.js";

describe("worker entry point", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("starts without an HTTP server and closes on SIGTERM", async () => {
    // Worker-only placeholder key (TST-07), not a real secret.
    vi.stubEnv("CHAINOPS_WALLET_KEY", Buffer.alloc(32, 1).toString("base64"));
    const transaction = vi.spyOn(DatabaseService.prototype, "withTransaction");
    const signals = new EventEmitter();
    const { app, stopped } = await startWorker(signals);
    const close = vi.spyOn(app, "close");

    expect("listen" in app).toBe(false);
    expect(transaction).not.toHaveBeenCalled();
    signals.emit("SIGTERM");

    await expect(stopped).resolves.toBeUndefined();
    expect(close).toHaveBeenCalledOnce();
  });
});
