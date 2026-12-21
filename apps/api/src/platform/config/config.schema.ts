// One Zod schema per process (ADR-009 rule 3). Names, services, types and defaults come from
// docs/predev/02-Platform/Configuration-List.md; each process lists only the variables that
// Compose passes to it (CFG-04). Defaults marked "by profile" depend on
// CHAINOPS_INSTALL_PROFILE, and an explicitly set variable always wins (CFG-05).
import { isAbsolute } from "node:path";
import { z } from "zod";

export type InstallProfile = "local" | "hosted";
export type ConfigRuntime = "api" | "worker" | "migrate";

const byProfile = <T>(profile: InstallProfile, local: T, hosted: T): T =>
  profile === "local" ? local : hosted;

const text = () => z.string().min(1);
const int = (min: number, max = Number.MAX_SAFE_INTEGER) =>
  z.coerce.number().int().min(min).max(max);
const port = () => int(1, 65535);
const bool = () => z.enum(["true", "false"]).transform((value) => value === "true");
const httpUrl = () =>
  z.url({ protocol: /^https?$/ }).refine((value) => !value.endsWith("/"), "no trailing slash");
const postgresUrl = () => z.url({ protocol: /^postgres(ql)?$/ });
/** 32 random bytes in base64 (ADR-009 rule 5, ADR-016). */
const key32 = () =>
  z
    .string()
    .regex(/^[A-Za-z0-9+/]+={0,2}$/)
    .refine((value) => Buffer.from(value, "base64").length === 32, "must be 32 bytes in base64");

const general = (profile: InstallProfile) => ({
  NODE_ENV: z.enum(["development", "production", "test"]).default("production"),
  CHAINOPS_INSTALL_PROFILE: z.enum(["local", "hosted"]).default("local"),
  LOG_LEVEL: z
    .enum(["trace", "debug", "info", "warn", "error"])
    .default(byProfile(profile, "debug", "info")),
});

const appProcess = (profile: InstallProfile) => ({
  ...general(profile),
  CHAINOPS_PUBLIC_URL: httpUrl()
    .refine((value) => profile === "local" || value.startsWith("https://"), "https on hosted")
    .default("http://localhost:3000"),
  CHAINOPS_INSTALL_ID: z.uuid(),
  CHAINOPS_LOG_FORMAT: z.enum(["json", "pretty"]).default(byProfile(profile, "pretty", "json")),
  DATABASE_URL: postgresUrl(),
  DATABASE_URL_DIRECT: postgresUrl().optional(),
  DB_PROFILE: z.enum(["standard", "neon"]).default("standard"),
  CHAINOPS_DATA_KEY: key32(),
  CHAINOPS_DATA_KEY_PREVIOUS: key32().optional(),
  CHAINOPS_RUNS_ENABLED: bool().default(true),
  CHAINOPS_RUNS_PER_ORG_PER_DAY: int(0).default(byProfile(profile, 0, 20)),
  CHAINOPS_RUNNER_DEFAULT_NODE: z.enum(["22", "24", "26"]).default("24"),
  CHAINOPS_LOCAL_RPC_URL: httpUrl().default("http://hardhat-node:8545"),
  CHAINOPS_ALLOW_PRIVATE_RPC: bool()
    // Configuration-List §5: never true on hosted.
    .refine((value) => profile === "local" || !value, "never true on hosted")
    .default(false),
  CHAINOPS_GITHUB_APP_ID: int(1).optional(),
  CHAINOPS_GITHUB_APP_PRIVATE_KEY: text().optional(),
  CHAINOPS_EMAIL_TRANSPORT: z
    .enum(["console", "smtp"])
    .default(byProfile(profile, "console", "smtp")),
  CHAINOPS_STORAGE_DIR: z
    .string()
    .refine(isAbsolute, "must be an absolute path")
    .default("/var/lib/chainops/storage"),
});

const apiShape = (profile: InstallProfile) => ({
  ...appProcess(profile),
  CHAINOPS_WORKER_INTERNAL_URL: httpUrl().default("http://worker:3002"),
  CHAINOPS_API_PORT: port().default(3001),
  // ASSUMPTION: optional here because "required until the GitHub App exists" depends on the
  // database; M1's setup flow enforces it. If it must be required, drop .optional().
  CHAINOPS_SETUP_TOKEN: z.string().min(32).optional(),
  CHAINOPS_SIGNUP_MODE: z
    .enum(["open", "invite", "closed"])
    .default(byProfile(profile, "open", "invite")),
  CHAINOPS_EMAIL_VERIFICATION: z
    .enum(["required", "optional", "off"])
    .default(byProfile(profile, "optional", "required")),
  CHAINOPS_COOKIE_SECURE: z
    .enum(["auto", "true", "false"])
    // ADR-019 rule 2.3: false is refused on hosted.
    .refine((value) => profile === "local" || value !== "false", "false is refused on hosted")
    .default("auto"),
  CHAINOPS_GITHUB_APP_SLUG: text().optional(),
  CHAINOPS_GITHUB_APP_WEBHOOK_SECRET: text().optional(),
  CHAINOPS_GITHUB_APP_CLIENT_ID: text().optional(),
  CHAINOPS_GITHUB_APP_CLIENT_SECRET: text().optional(),
  CHAINOPS_WEBHOOK_PROXY_URL: z.url({ protocol: /^https$/ }).optional(),
  // The api must never hold deployer keys (Configuration-List §3, ADR-016): presence fails.
  CHAINOPS_WALLET_KEY: z.never().optional(),
  CHAINOPS_WALLET_KEY_PREVIOUS: z.never().optional(),
});

const workerShape = (profile: InstallProfile) => ({
  ...appProcess(profile),
  CHAINOPS_WORKER_PORT: port().default(3002),
  CHAINOPS_QUEUE_BACKSTOP_POLL_SECONDS: int(1).optional(),
  CHAINOPS_WALLET_KEY: key32(),
  CHAINOPS_WALLET_KEY_PREVIOUS: key32().optional(),
  CHAINOPS_RUN_CONCURRENCY: int(1).default(byProfile(profile, 2, 1)),
  CHAINOPS_RUN_CPUS: z.coerce
    .number()
    .positive()
    .default(byProfile(profile, 2, 1)),
  CHAINOPS_RUN_MEMORY_MB: int(1).default(byProfile(profile, 4096, 3072)),
  CHAINOPS_RUN_PIDS_LIMIT: int(1).default(byProfile(profile, 512, 256)),
  CHAINOPS_RUN_WORKSPACE_MB: int(1).default(byProfile(profile, 3072, 2048)),
  CHAINOPS_RUN_TIMEOUT_MINUTES: int(1).default(byProfile(profile, 30, 20)),
  CHAINOPS_STAGE_TIMEOUT_CHECKOUT_MINUTES: int(1).default(2),
  // At most 9: the socket proxy ends a silent exec connection after 10 minutes (#210).
  CHAINOPS_STAGE_TIMEOUT_BUILD_MINUTES: int(1, 9).default(9),
  CHAINOPS_STAGE_TIMEOUT_TEST_MINUTES: int(1, 9).default(9),
  CHAINOPS_STAGE_TIMEOUT_SLITHER_MINUTES: int(1, 9).default(9),
  CHAINOPS_RUN_BUILD_NETWORK: text().default("chainops-build-egress"),
  CHAINOPS_RUN_LOG_STAGE_MAX_MB: int(1).default(5),
  CHAINOPS_RUN_LOG_TOTAL_MAX_MB: int(1).default(20),
  CHAINOPS_RUN_ARTIFACTS_MAX_MB: int(1).default(50),
  CHAINOPS_RUN_ARTIFACT_FILE_MAX_MB: int(1).default(10),
  CHAINOPS_RUN_ARTIFACT_MAX_FILES: int(1).default(2000),
  CHAINOPS_RUN_SOURCE_ARCHIVE_MAX_MB: int(1).default(100),
  CHAINOPS_RUNNER_IMAGE: text().default("ghcr.io/<GITHUB_OWNER>/chainops-runner"),
  // Without it no run container can be created, and Checkout ends as Execution error.
  CHAINOPS_RUNNER_IMAGE_DIGEST: z
    .string()
    .regex(/^sha256:[0-9a-f]{64}$/)
    .optional(),
  CHAINOPS_RUN_DOCKER_HOST: z
    .url({ protocol: /^(tcp|unix|https?)$/ })
    .default("tcp://run-docker-proxy:2375"),
  CHAINOPS_WATCHER_POLL_LOCAL_SECONDS: int(1).default(2),
  CHAINOPS_WATCHER_POLL_SEPOLIA_SECONDS: int(1).default(12),
  CHAINOPS_WATCHER_CHECKPOINT_MAX_MINUTES: int(1, 30).default(30),
  CHAINOPS_WATCHERS_ENABLED: bool().default(true),
  CHAINOPS_EMAIL_FROM: text().optional(),
  CHAINOPS_SMTP_HOST: text().optional(),
  CHAINOPS_SMTP_PORT: port().default(587),
  CHAINOPS_SMTP_SECURITY: z.enum(["starttls", "tls"]).default("starttls"),
  CHAINOPS_SMTP_USER: text().optional(),
  CHAINOPS_SMTP_PASSWORD: text().optional(),
  CHAINOPS_STORAGE_WARN_PERCENT: int(1, 99).default(70),
});

const migrateShape = (profile: InstallProfile) => ({
  ...general(profile),
  DATABASE_MIGRATOR_URL: postgresUrl(),
  CHAINOPS_RUN_TIMEOUT_MINUTES: int(1).default(byProfile(profile, 30, 20)),
});

/** Configuration-List §7: the smtp transport needs its sender settings in the worker. */
const smtpRequired = [
  "CHAINOPS_EMAIL_FROM",
  "CHAINOPS_SMTP_HOST",
  "CHAINOPS_SMTP_USER",
  "CHAINOPS_SMTP_PASSWORD",
] as const;

export function configSchema(runtime: "api", profile: InstallProfile): ReturnType<typeof apiSchema>;
export function configSchema(
  runtime: "worker",
  profile: InstallProfile,
): ReturnType<typeof workerSchema>;
export function configSchema(
  runtime: "migrate",
  profile: InstallProfile,
): ReturnType<typeof migrateSchema>;
export function configSchema(runtime: ConfigRuntime, profile: InstallProfile) {
  if (runtime === "api") return apiSchema(profile);
  if (runtime === "worker") return workerSchema(profile);
  return migrateSchema(profile);
}

const apiSchema = (profile: InstallProfile) =>
  z.object(apiShape(profile)).superRefine((config, context) => {
    // ADR-019 rule 7.5: until a provider is chosen, hosted refuses required verification
    // with the console transport (no email would ever reach the user).
    if (
      profile === "hosted" &&
      config.CHAINOPS_EMAIL_VERIFICATION === "required" &&
      config.CHAINOPS_EMAIL_TRANSPORT === "console"
    ) {
      context.addIssue({
        code: "custom",
        path: ["CHAINOPS_EMAIL_TRANSPORT"],
        message: "console is refused with required email verification on hosted",
      });
    }
  });
const migrateSchema = (profile: InstallProfile) => z.object(migrateShape(profile));
const workerSchema = (profile: InstallProfile) =>
  z.object(workerShape(profile)).superRefine((config, context) => {
    if (config.CHAINOPS_EMAIL_TRANSPORT !== "smtp") return;
    for (const name of smtpRequired) {
      if (config[name] === undefined) {
        context.addIssue({ code: "custom", path: [name], message: "required for smtp" });
      }
    }
  });

export type ApiConfig = z.output<ReturnType<typeof apiSchema>>;
export type WorkerConfig = z.output<ReturnType<typeof workerSchema>>;
export type MigrateConfig = z.output<ReturnType<typeof migrateSchema>>;
export type RuntimeConfig<R extends ConfigRuntime> = R extends "api"
  ? ApiConfig
  : R extends "worker"
    ? WorkerConfig
    : MigrateConfig;

/** Variables whose values are secrets (Configuration-List "Secret" column). */
export const SECRET_NAMES = [
  "DATABASE_URL",
  "DATABASE_URL_DIRECT",
  "DATABASE_MIGRATOR_URL",
  "CHAINOPS_DATA_KEY",
  "CHAINOPS_DATA_KEY_PREVIOUS",
  "CHAINOPS_WALLET_KEY",
  "CHAINOPS_WALLET_KEY_PREVIOUS",
  "CHAINOPS_SETUP_TOKEN",
  "CHAINOPS_GITHUB_APP_PRIVATE_KEY",
  "CHAINOPS_GITHUB_APP_WEBHOOK_SECRET",
  "CHAINOPS_GITHUB_APP_CLIENT_SECRET",
  "CHAINOPS_SMTP_PASSWORD",
] as const;
