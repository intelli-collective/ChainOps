import { Writable } from "node:stream";
import pino from "pino";
import { afterEach, describe, expect, it } from "vitest";
import { setCorrelationIdSource } from "./correlation.js";
import { knownSecretValues, loggerOptions } from "./logger.options.js";
import { maskSecrets } from "./mask-secrets.js";

// Placeholders only (TST-07); generated per test run, never real secrets.
const DATA_KEY = Buffer.alloc(32, 7).toString("base64");
const SETUP_TOKEN = "placeholder-setup-token-0123456789abcdef";
const PRIVATE_KEY = "-----BEGIN PRIVATE KEY-----\nplaceholder\n-----END PRIVATE KEY-----";
const config = {
  CHAINOPS_DATA_KEY: DATA_KEY,
  CHAINOPS_SETUP_TOKEN: SETUP_TOKEN,
  CHAINOPS_GITHUB_APP_PRIVATE_KEY: PRIVATE_KEY,
  DATABASE_URL: "postgresql://chainops_app:placeholder-db-pass@postgres:5432/chainops",
  LOG_LEVEL: "info",
};

function capture(service: "api" | "worker" = "api") {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk: Buffer, _encoding, done) {
      lines.push(chunk.toString());
      done();
    },
  });
  const log = pino(
    loggerOptions(
      service,
      { LOG_LEVEL: "debug" },
      knownSecretValues((name) => config[name as keyof typeof config]),
    ),
    stream,
  );
  return { log, lines };
}

afterEach(() => setCorrelationIdSource(() => undefined));

describe("platform logger", () => {
  it("[AC-T-P-009-02] masks a key or token value wherever it appears in a log line", () => {
    const { log, lines } = capture();

    log.info(
      {
        event: "test.leak",
        detail: `key=${DATA_KEY}`,
        nested: { value: SETUP_TOKEN },
        pem: PRIVATE_KEY,
      },
      `token ${SETUP_TOKEN} in the message`,
    );

    const line = lines.join("");
    expect(line).not.toContain(DATA_KEY);
    expect(line).not.toContain(SETUP_TOKEN);
    expect(line).not.toContain("placeholder\\n");
    expect(line).not.toContain("placeholder-db-pass");
    const entry = JSON.parse(line) as Record<string, unknown>;
    expect(entry).toMatchObject({
      msg: "token [REDACTED] in the message",
      detail: "key=[REDACTED]",
      nested: { value: "[REDACTED]" },
      pem: "[REDACTED]",
    });
  });

  it("[ADR-009 rule 10] redacts secret-named fields even with unknown values", () => {
    const { log, lines } = capture();

    log.info({
      event: "test.redact",
      user: { password: "pw-not-in-config" },
      env: { rpcUrl: "https://rpc.example/<RPC_KEY>", token: "t" },
      req: { headers: { authorization: "Bearer x", cookie: "sid=1", accept: "json" } },
    });

    const entry = JSON.parse(lines.join("")) as Record<string, unknown>;
    expect(entry).toMatchObject({
      user: { password: "[REDACTED]" },
      env: { rpcUrl: "[REDACTED]", token: "[REDACTED]" },
      req: { headers: { authorization: "[REDACTED]", cookie: "[REDACTED]", accept: "json" } },
    });
  });

  it("[ADR-009 rule 8] writes service, level label and the correlation id field", () => {
    const { log, lines } = capture("worker");
    setCorrelationIdSource(() => "0193-correlation");

    log.debug({ event: "job.completed" }, "done");

    expect(JSON.parse(lines.join(""))).toMatchObject({
      service: "worker",
      level: "debug",
      correlationId: "0193-correlation",
      event: "job.completed",
      msg: "done",
    });
  });

  it("[#523] masks a known secret inside a serialized error's cause chain", () => {
    const { log, lines } = capture();

    const inner = new Error(`token ${SETUP_TOKEN} rejected`);
    const outer = new Error("GitHub App setup failed", { cause: inner });
    log.error({ err: outer, event: "test.cause" });

    const line = lines.join("");
    expect(line).not.toContain(SETUP_TOKEN);
    const entry = JSON.parse(line) as { err: { message: string } };
    expect(entry.err.message).toContain("[REDACTED]");
  });

  it("leaves short values alone so ordinary words are not masked", () => {
    expect(maskSecrets("info about abc", ["abc", "info"])).toBe("info about abc");
    expect(maskSecrets("abcdefgh-longer abcdefgh", ["abcdefgh", "abcdefgh-longer"])).toBe(
      "[REDACTED] [REDACTED]",
    );
  });
});
