// Playwright E2E tests against the Compose stack (ADR-010, TST-01, TST-13, ADR-030 rule 7.3).
// Start the stack first (`pnpm dev`, or CI `e2e.yml`), then `pnpm test:e2e`.
import { defineConfig, devices } from "@playwright/test";

const ci = process.env.CI === "true";

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.e2e.ts",
  // One shared stack and one chain: tests must not run in parallel against them.
  workers: 1,
  fullyParallel: false,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  reporter: ci ? [["github"], ["list"]] : "list",
  use: {
    // Compose publishes on loopback (SET-01). Use the existing allowed localhost origin:
    // Next dev rejects 127.0.0.1's HMR origin, leaving client hydration pending.
    baseURL: process.env.CHAINOPS_E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
