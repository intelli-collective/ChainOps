// Platform logger settings (ADR-009 rules 7-11, Logging-and-Health LOG-01..10).
import { randomUUID } from "node:crypto";
import type { IncomingMessage } from "node:http";
import type { Params } from "nestjs-pino";
import pino, { type DestinationStream, type LoggerOptions } from "pino";
import pinoPretty from "pino-pretty";
import { SECRET_NAMES } from "../config/config.schema.js";
import { currentCorrelationId } from "./correlation.js";
import { REDACTED, maskSecrets } from "./mask-secrets.js";

export type LogService = "api" | "worker" | "migrate";

export interface LogSettings {
  readonly LOG_LEVEL: string;
  readonly CHAINOPS_LOG_FORMAT?: "json" | "pretty";
}

/** ADR-009 rule 10, exact list. */
export const REDACT_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  'res.headers["set-cookie"]',
  "*.password",
  "*.privateKey",
  "*.secret",
  "*.token",
  "*.rpcUrl",
  "*.apiKey",
  "*.clientSecret",
  "*.webhookSecret",
  "*.encryptedValue",
];

/** Liveness probes run every few seconds; their request lines are noise. */
const QUIET_PATHS = ["/api/v1/health/", "/internal/health/"];

/** Secret values from the validated config, plus the passwords inside database URLs. */
export function knownSecretValues(get: (name: string) => unknown): string[] {
  const values: string[] = [];
  for (const name of SECRET_NAMES) {
    const value = get(name);
    if (typeof value !== "string") continue;
    values.push(value);
    if (name.startsWith("DATABASE_")) {
      const password = URL.parse(value)?.password;
      if (password) values.push(decodeURIComponent(password));
    }
  }
  return values;
}

export function loggerOptions(
  service: LogService,
  settings: LogSettings,
  secrets: readonly string[],
): LoggerOptions {
  return {
    level: settings.LOG_LEVEL,
    base: { service },
    messageKey: "msg",
    timestamp: pino.stdTimeFunctions.isoTime,
    formatters: { level: (label) => ({ level: label }) },
    redact: { paths: REDACT_PATHS, censor: REDACTED },
    mixin() {
      const correlationId = currentCorrelationId();
      return correlationId ? { correlationId } : {};
    },
    // Safety net for secrets logged by value, in any field or in the message (ADR-009 rule 10).
    hooks: { streamWrite: (line) => maskSecrets(line, secrets) },
  };
}

/** stdout as JSON lines; human-readable lines when CHAINOPS_LOG_FORMAT=pretty (local). */
export function logDestination(settings: LogSettings): DestinationStream {
  return settings.CHAINOPS_LOG_FORMAT === "pretty"
    ? pinoPretty({ colorize: false, translateTime: "SYS:HH:MM:ss.l", ignore: "pid,hostname" })
    : pino.destination(1);
}

// ASSUMPTION: a caller-supplied X-Request-Id (from Caddy) is kept when it looks like an ID;
// otherwise a random UUID. #100 (platform/context) takes over ID creation (UUIDv7, ADR-008 r26).
function requestId(req: IncomingMessage): string {
  const header = req.headers["x-request-id"];
  return typeof header === "string" && /^[A-Za-z0-9-]{8,64}$/.test(header) ? header : randomUUID();
}

/** nestjs-pino settings for the api and the worker's internal HTTP server. */
export function loggerParams(
  service: "api" | "worker",
  settings: LogSettings,
  secrets: readonly string[],
): Params {
  return {
    pinoHttp: [
      {
        ...loggerOptions(service, settings, secrets),
        genReqId: requestId,
        customAttributeKeys: { reqId: "correlationId", responseTime: "durationMs" },
        customProps: () => ({ event: "http.request", module: "platform" }),
        autoLogging: {
          ignore: (req) => QUIET_PATHS.some((path) => req.url?.startsWith(path) ?? false),
        },
        // No bodies at info (ADR-009 rule 9): pino-http's default serializers log none.
      },
      logDestination(settings),
    ],
  };
}
