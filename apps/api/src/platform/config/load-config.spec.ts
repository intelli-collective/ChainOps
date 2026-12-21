import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ConfigError, loadConfig } from "./load-config.js";

// Placeholders only (TST-07): an all-zero key and a fixed UUID are not secrets.
const KEY = Buffer.alloc(32).toString("base64");
const OTHER_KEY = Buffer.alloc(32, 1).toString("base64");
const base = {
  CHAINOPS_INSTALL_ID: "00000000-0000-4000-8000-000000000000",
  CHAINOPS_DATA_KEY: KEY,
  DATABASE_URL: "postgresql://chainops_app:placeholder@postgres:5432/chainops",
};
const worker = { ...base, CHAINOPS_WALLET_KEY: OTHER_KEY };

function problems(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(ConfigError);
    return (error as ConfigError).message;
  }
  throw new Error("expected a ConfigError");
}

describe("loadConfig", () => {
  it("[CFG-04] accepts native absolute storage paths and refuses relative paths", () => {
    const storage = resolve(".local", "storage");
    expect(loadConfig("api", { ...base, CHAINOPS_STORAGE_DIR: storage }).CHAINOPS_STORAGE_DIR).toBe(
      storage,
    );
    expect(problems(() => loadConfig("api", { ...base, CHAINOPS_STORAGE_DIR: "./storage" }))).toBe(
      "Invalid config: CHAINOPS_STORAGE_DIR (must be an absolute path)",
    );
  });

  it("[AC-T-P-009-01] names every missing required variable in one message", () => {
    expect(problems(() => loadConfig("api", {}))).toBe(
      "Invalid config: CHAINOPS_DATA_KEY (required), CHAINOPS_INSTALL_ID (required), DATABASE_URL (required)",
    );
    expect(problems(() => loadConfig("migrate", {}))).toBe(
      "Invalid config: DATABASE_MIGRATOR_URL (required)",
    );
  });

  it("[AC-T-P-009-01] never prints a value, even an invalid one", () => {
    const message = problems(() =>
      loadConfig("api", { ...base, CHAINOPS_DATA_KEY: "short-secret-value" }),
    );
    expect(message).toBe("Invalid config: CHAINOPS_DATA_KEY (invalid)");
    expect(message).not.toContain("short-secret-value");
  });

  it("[ADR-015 r10] keeps exec stage limits under the socket proxy's 10-minute idle timeout", () => {
    expect(loadConfig("worker", worker).CHAINOPS_STAGE_TIMEOUT_BUILD_MINUTES).toBe(9);
    for (const name of [
      "CHAINOPS_STAGE_TIMEOUT_BUILD_MINUTES",
      "CHAINOPS_STAGE_TIMEOUT_TEST_MINUTES",
      "CHAINOPS_STAGE_TIMEOUT_SLITHER_MINUTES",
    ]) {
      expect(problems(() => loadConfig("worker", { ...worker, [name]: "10" }))).toBe(
        `Invalid config: ${name} (invalid)`,
      );
    }
  });

  it("treats an empty value as unset", () => {
    expect(problems(() => loadConfig("api", { ...base, DATABASE_URL: "" }))).toBe(
      "Invalid config: DATABASE_URL (required)",
    );
  });

  it("[CFG-04] refuses a wallet key in the api and requires it in the worker", () => {
    expect(problems(() => loadConfig("api", worker))).toBe(
      "Invalid config: CHAINOPS_WALLET_KEY (not allowed)",
    );
    expect(problems(() => loadConfig("worker", base))).toBe(
      "Invalid config: CHAINOPS_WALLET_KEY (required)",
    );
    expect(loadConfig("worker", worker).CHAINOPS_WALLET_KEY).toBe(OTHER_KEY);
  });

  it("[CFG-05] applies profile defaults and lets an explicit value win", () => {
    const local = loadConfig("worker", worker);
    expect(local).toMatchObject({
      CHAINOPS_INSTALL_PROFILE: "local",
      LOG_LEVEL: "debug",
      CHAINOPS_LOG_FORMAT: "pretty",
      CHAINOPS_RUN_TIMEOUT_MINUTES: 30,
      CHAINOPS_RUNS_ENABLED: true,
    });

    const hosted = {
      ...worker,
      CHAINOPS_INSTALL_PROFILE: "hosted",
      CHAINOPS_PUBLIC_URL: "https://chainops.example",
      CHAINOPS_EMAIL_TRANSPORT: "console",
    };
    expect(loadConfig("worker", hosted)).toMatchObject({
      LOG_LEVEL: "info",
      CHAINOPS_LOG_FORMAT: "json",
      CHAINOPS_RUN_TIMEOUT_MINUTES: 20,
    });
    expect(
      loadConfig("worker", { ...hosted, CHAINOPS_RUN_TIMEOUT_MINUTES: "15" })
        .CHAINOPS_RUN_TIMEOUT_MINUTES,
    ).toBe(15);
  });

  it("refuses unsafe values on hosted", () => {
    const hosted = { ...base, CHAINOPS_INSTALL_PROFILE: "hosted" };
    expect(
      problems(() =>
        loadConfig("api", {
          ...hosted,
          CHAINOPS_PUBLIC_URL: "http://chainops.example",
          CHAINOPS_COOKIE_SECURE: "false",
          CHAINOPS_ALLOW_PRIVATE_RPC: "true",
        }),
      ),
    ).toBe(
      "Invalid config: CHAINOPS_ALLOW_PRIVATE_RPC (never true on hosted), " +
        "CHAINOPS_COOKIE_SECURE (false is refused on hosted), CHAINOPS_PUBLIC_URL (https on hosted)",
    );
    expect(problems(() => loadConfig("api", { ...base, CHAINOPS_INSTALL_PROFILE: "cloud" }))).toBe(
      "Invalid config: CHAINOPS_INSTALL_PROFILE (invalid)",
    );
  });

  it("[ADR-019 rule 7.5] refuses console email with required verification on hosted", () => {
    const hosted = {
      ...base,
      CHAINOPS_INSTALL_PROFILE: "hosted",
      CHAINOPS_PUBLIC_URL: "https://chainops.example",
    };
    expect(
      problems(() => loadConfig("api", { ...hosted, CHAINOPS_EMAIL_TRANSPORT: "console" })),
    ).toBe(
      "Invalid config: CHAINOPS_EMAIL_TRANSPORT (console is refused with required email verification on hosted)",
    );
    expect(
      loadConfig("api", {
        ...hosted,
        CHAINOPS_EMAIL_TRANSPORT: "console",
        CHAINOPS_EMAIL_VERIFICATION: "optional",
      }).CHAINOPS_EMAIL_TRANSPORT,
    ).toBe("console");
    expect(loadConfig("api", base).CHAINOPS_EMAIL_TRANSPORT).toBe("console");
  });

  it("requires the smtp sender settings in the worker", () => {
    expect(
      problems(() => loadConfig("worker", { ...worker, CHAINOPS_EMAIL_TRANSPORT: "smtp" })),
    ).toBe(
      "Invalid config: CHAINOPS_EMAIL_FROM (required for smtp), CHAINOPS_SMTP_HOST (required for smtp), " +
        "CHAINOPS_SMTP_PASSWORD (required for smtp), CHAINOPS_SMTP_USER (required for smtp)",
    );
  });
});
