import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";
import { startWorker } from "./worker.js";

describe("worker entry point", () => {
  it("starts without an HTTP server and closes on SIGTERM", async () => {
    const signals = new EventEmitter();
    const { app, stopped } = await startWorker(signals);
    const close = vi.spyOn(app, "close");

    expect("listen" in app).toBe(false);
    signals.emit("SIGTERM");

    await expect(stopped).resolves.toBeUndefined();
    expect(close).toHaveBeenCalledOnce();
  });
});
