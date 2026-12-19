// C-009 Slither contract for real and stand-in providers. Policy coverage remains stand-in only.
import { readFileSync } from "node:fs";
import { m1, m4, type CallContext, type ScanFailureReason } from "@chainops/contracts";
import type { INestApplicationContext } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { and, eq, sql } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  seedGovernanceRuns,
  seedSlitherRun,
  setGovernanceFixtureArchived,
} from "../../../../test/support/m1/governance-runs.js";
import {
  cleanSlitherRun,
  RunSandboxStandIn,
  SandboxError,
} from "../../../../test/support/stand-ins/m1/run-sandbox.stand-in.js";
import { run128Evidence } from "../../../../test/support/stand-ins/m1/index.js";
import {
  allowedPolicyResult,
  cleanSlitherResult,
  StageServiceStandIn,
} from "../../../../test/support/stand-ins/m4/index.js";
import { STAND_IN_CORRELATION_ID, userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { NonRetryableJobError, UnavailableError } from "../../../platform/errors/platform.error.js";
import { WorkerModule } from "../../../worker.module.js";
import { SLITHER_OUTPUT_MAX_BYTES } from "../application/slither-output.js";
import { findingObservations } from "../infra/tables/finding-observations.table.js";
import { securityScans } from "../infra/tables/security-scans.table.js";

type StageService = m4.StageService;
const zero = cleanSlitherResult.findingCounts;
const ctx: CallContext = {
  actor: { kind: "system", component: "m1.run-executor" },
  projectId: fx.project.chainVault.id,
  organizationId: fx.org.chainOpsTeam.id,
  correlationId: STAND_IN_CORRELATION_ID,
};
const evidence = run128Evidence;

const stageContract = defineContractSuite<{
  service: StageService;
  evidence: m1.RunEvidence;
  sandbox: m1.RunSandbox;
}>("C-009 Slither", (subject) => {
  it("[C-009] returns the documented terminal shape and replays the same result", async () => {
    const { service, evidence, sandbox } = subject();
    const result = await service.runSlither(ctx, sandbox, evidence);
    expect(result).toEqual({
      scanId: expect.any(String) as unknown,
      status: "succeeded",
      findingCounts: zero,
    });
    expect(await service.runSlither(ctx, sandbox, evidence)).toEqual(result);
  });
});

stageContract("stand-in", () => ({
  service: new StageServiceStandIn(),
  evidence,
  sandbox: new RunSandboxStandIn({ runId: evidence.runId }),
}));

const policyContract = defineContractSuite<StageService>("C-009 Policy", (stages) => {
  it("[C-009] evaluatePolicy binds a policy version and returns a decision", async () => {
    const service = stages();
    const result = await service.evaluatePolicy(ctx, {
      evidence,
      scanId: cleanSlitherResult.scanId,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.decision).toMatch(/^(allowed|review_required|blocked)$/);
    expect(result.value.policyVersion).toBeGreaterThanOrEqual(1);
  });

  it("[C-009] evaluatePolicy is idempotent per run", async () => {
    const service = stages();
    const input = { evidence, scanId: cleanSlitherResult.scanId };
    const first = await service.evaluatePolicy(ctx, input);
    expect(await service.evaluatePolicy(ctx, input)).toEqual(first);
  });
});

policyContract("stand-in", () => new StageServiceStandIn());

it("[C-009] stand-in returns the configured answers", async () => {
  const blocked = { ...allowedPolicyResult, decision: "blocked" as const };
  const service = new StageServiceStandIn({
    slither: { ...cleanSlitherResult, findingCounts: { ...zero, high: 2 } },
    policy: { ok: true, value: blocked },
  });
  const user = userCtx(fx.user.developer.id);
  const sandbox = new RunSandboxStandIn({ runId: evidence.runId });
  expect((await service.runSlither(user, sandbox, evidence)).findingCounts.high).toBe(2);
  expect(
    await service.evaluatePolicy(user, { evidence, scanId: cleanSlitherResult.scanId }),
  ).toEqual({
    ok: true,
    value: blocked,
  });
  expect(service.calls.map((call) => call.method)).toEqual(["runSlither", "evaluatePolicy"]);
});

let pg: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
let app: INestApplicationContext | undefined;
let reader: m1.RunReadService;
let service: StageService;
let database: DatabaseService;
let fixtureDatabase: DatabaseService;
let fixtureRuns: Awaited<ReturnType<typeof seedGovernanceRuns>>;
let runNumber = 9100;

beforeAll(async () => {
  pg = await startTestDatabase();
  vi.stubEnv("DATABASE_URL", pg.databaseUrl);
  vi.stubEnv("CHAINOPS_PUBLIC_URL", "http://localhost:3000");
  vi.stubEnv("CHAINOPS_WALLET_KEY", randomBytes(32).toString("base64"));
  vi.stubEnv("CHAINOPS_STAGE_TIMEOUT_SLITHER_MINUTES", "4");
  app = await NestFactory.createApplicationContext(WorkerModule, {
    logger: false,
    abortOnError: false,
  });
  database = app.get(DatabaseService);
  reader = app.get(m1.RUN_READ_SERVICE);
  service = app.get(m4.STAGE_SERVICE);
  fixtureDatabase = new DatabaseService("worker");
  fixtureRuns = await fixtureDatabase.withTransaction(seedGovernanceRuns);
});

afterAll(async () => {
  try {
    await app?.close();
    await fixtureDatabase?.onApplicationShutdown();
  } finally {
    await pg?.stop();
    vi.unstubAllEnvs();
  }
});

async function newEvidence(ready = true) {
  const number = ++runNumber;
  const runId = await fixtureDatabase.withTransaction((tx) => seedSlitherRun(tx, number, ready));
  const found = await reader.getEvidence(ctx, runId);
  if (!found.ok) throw new Error("Expected persisted fixture evidence");
  return found.value;
}

async function getScan({ runId, projectId }: m1.RunEvidence) {
  const [row] = await fixtureDatabase.db
    .select()
    .from(securityScans)
    .where(and(eq(securityScans.runId, runId), eq(securityScans.projectId, projectId)));
  return row;
}

const output = (results: unknown) => JSON.stringify({ success: true, error: null, results });
const empty = output({ detectors: [] });
const summary = (analysed: string) => ({
  console: { stdout: "", stderr: `. analyzed (${analysed} detectors), 0 result(s) found\n` },
});
// Real Slither 0.11.6 output for ChainVault (test/fixtures/slither/README.md).
const realChainVault = (
  JSON.parse(
    readFileSync(
      new URL("../../../../test/fixtures/slither/chainvault-slither-0.11.6.json", import.meta.url),
      "utf8",
    ),
  ) as { results: { detectors: Record<string, unknown>[] } }
).results.detectors;
const chainVault = [
  ["reentrancy-eth", "High"],
  ["reentrancy-events", "Low"],
  ["incorrect-equality", "Medium"],
  ["incorrect-equality", "Medium"],
  ["low-level-calls", "Informational"],
  ["low-level-calls", "Informational"],
  ["naming-convention", "Informational"],
  ["naming-convention", "Informational"],
].map(([check, impact]) => ({ check, impact }));

function sandboxFor(
  evidence: m1.RunEvidence,
  data: string | Uint8Array | undefined,
  toolResult: m1.ToolRunResult = cleanSlitherRun,
  toolVersions: Readonly<Record<string, string>> = { slither: "0.11.6" },
) {
  const files: Record<string, string | Uint8Array> = {};
  const sandbox = new RunSandboxStandIn({ runId: evidence.runId, files, toolResult, toolVersions });
  const runTool = sandbox.runTool.bind(sandbox);
  const run = vi.spyOn(sandbox, "runTool").mockImplementation(async (tool, args, options) => {
    if (data !== undefined) files[args.jsonOutPath] = data;
    return runTool(tool, args, options);
  });
  return {
    sandbox,
    run,
    read: vi.spyOn(sandbox, "readWorkspaceFile"),
    versions: vi.spyOn(sandbox, "toolVersions"),
  };
}

stageContract("real", async () => {
  const evidence = await newEvidence();
  return { service, evidence, sandbox: sandboxFor(evidence, empty).sandbox };
});

it.each([
  { detectors: realChainVault, optimization: 0 },
  {
    detectors: [
      ...realChainVault,
      { ...realChainVault[0], check: "cache-array-length", impact: "Optimization" },
    ],
    optimization: 1,
  },
])(
  "[AC-M4.1.F01-01] binds the exact revision and counts exit-255 findings ($optimization optimization)",
  async ({ detectors, optimization }) => {
    const evidence = await newEvidence();
    const { sandbox, run, read, versions } = sandboxFor(evidence, output({ detectors }), {
      ...cleanSlitherRun,
      exitCode: 255,
    });
    const result = await service.runSlither(ctx, sandbox, evidence);
    expect(result).toEqual({
      scanId: expect.any(String) as unknown,
      status: "succeeded",
      findingCounts: { high: 1, medium: 2, low: 1, informational: 4, optimization },
    });
    // One observation per result: the counts and the stored rows describe the same scan.
    const stored = await fixtureDatabase.db
      .select()
      .from(findingObservations)
      .where(eq(findingObservations.scanId, result.scanId));
    expect(stored).toHaveLength(detectors.length);
    expect(stored.map((row) => row.ordinal).sort((a, b) => a - b)).toEqual(
      detectors.map((_, index) => index + 1),
    );
    expect(stored.every((row) => row.projectId === evidence.projectId)).toBe(true);
    const path = sandbox.toolRuns[0]?.args.jsonOutPath;
    expect(path).toMatch(/^\.chainops-slither-[a-f0-9-]{36}\.json$/);
    expect(run).toHaveBeenCalledExactlyOnceWith(
      "slither",
      { target: ".", jsonOutPath: path },
      { timeoutMs: 240_000 },
    );
    expect(read).toHaveBeenCalledExactlyOnceWith(path);
    const record = await getScan(evidence);
    expect(record).toMatchObject({
      id: result.scanId,
      runId: evidence.runId,
      projectId: evidence.projectId,
      commitSha: evidence.commitSha,
      branch: "feature/slither",
      tool: "slither",
      toolVersion: "0.11.6",
      failureReason: null,
      status: "succeeded",
      findingCounts: result.findingCounts,
      startedAt: expect.any(Date) as unknown,
      finishedAt: expect.any(Date) as unknown,
    });
    expect(record?.updatedAt).toEqual(record?.finishedAt);
    sandbox.close();
    expect(await service.runSlither(ctx, sandbox, evidence)).toEqual(result);
    expect(run).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledTimes(1);
    expect(versions).toHaveBeenCalledTimes(1);
  },
);

it.each([
  ["explicit", empty],
  ["native 0.11.6 with the console summary", output(summary("3 contracts with 102"))],
])(
  "[C-009] accepts %s empty output at exit 0 and falls back to recorded tool metadata",
  async (_label, data) => {
    const evidence = await newEvidence();
    const { sandbox } = sandboxFor(evidence, data, cleanSlitherRun, { slither: "\u0085" });
    expect(await service.runSlither(ctx, sandbox, evidence)).toMatchObject({
      status: "succeeded",
      findingCounts: zero,
    });
    expect(await getScan(evidence)).toMatchObject({
      toolVersion: "recorded-version",
      failureReason: null,
    });
  },
);

const nestedOutput = (arrayDepth: number) =>
  output({
    detectors: [],
    nested: JSON.parse("[".repeat(arrayDepth) + "0" + "]".repeat(arrayDepth)) as unknown,
  });

// The envelope and results contribute two levels. This JSON has 16 fixed
// structural delimiters plus one comma between each pair of array entries.
const delimiterOutput = (delimiters: number) =>
  output({ detectors: [], nested: Array<number>(delimiters - 15).fill(0) });

it.each([
  ["depth 64", nestedOutput(62)],
  ["250,000 structural delimiters", delimiterOutput(250_000)],
])("[C-009] accepts valid output at %s", async (_label, data) => {
  const evidence = await newEvidence();
  const { sandbox } = sandboxFor(evidence, data);
  expect(await service.runSlither(ctx, sandbox, evidence)).toMatchObject({
    status: "succeeded",
    findingCounts: zero,
  });
});

const failedOutputs: [string, string | Uint8Array | undefined, number, ScanFailureReason][] = [
  ["non-scanner exit with success JSON", empty, 1, "tool_error"],
  [
    "scanner error at exit 255",
    JSON.stringify({ success: false, error: "fixture error", results: {} }),
    255,
    "tool_error",
  ],
  [
    "scanner error at exit 0",
    JSON.stringify({ success: false, error: "fixture error", results: {} }),
    0,
    "tool_error",
  ],
  ["missing file", undefined, 0, "unreadable_output"],
  ["malformed JSON", "{", 0, "unreadable_output"],
  ["invalid UTF-8", Uint8Array.of(0xc3, 0x28), 0, "unreadable_output"],
  ["missing results", JSON.stringify({ success: true, error: null }), 0, "unreadable_output"],
  ["null detectors", output({ detectors: null }), 0, "unreadable_output"],
  ["unexpected results structure", output({ printers: [] }), 0, "unreadable_output"],
  [
    "inconsistent success and error fields",
    JSON.stringify({ success: true, error: "fixture error", results: {} }),
    0,
    "unreadable_output",
  ],
  [
    "unsupported severity",
    output({ detectors: [{ check: "fixture", impact: "Critical" }] }),
    255,
    "unreadable_output",
  ],
  ["missing detector check", output({ detectors: [{ impact: "High" }] }), 255, "unreadable_output"],
  ["excessive depth with valid JSON", nestedOutput(63), 0, "unreadable_output"],
  ["excessive structural delimiters", delimiterOutput(250_001), 0, "unreadable_output"],
  [
    "oversize from the capability",
    new Uint8Array(SLITHER_OUTPUT_MAX_BYTES + 1),
    0,
    "unreadable_output",
  ],
  [
    "a result the normalizer cannot accept",
    output({ detectors: [{ check: "fixture", impact: "High" }] }),
    255,
    "unreadable_output",
  ],
  ["native empty at exit 255", output({}), 255, "unreadable_output"],
  ["empty result without a summary at exit 0", output({}), 0, "unreadable_output"],
  [
    "a forged zero-contract summary at exit 0",
    output(summary("0 contracts with 102")),
    0,
    "unreadable_output",
  ],
  [
    "a finding whose file cannot be placed in the repository",
    output({
      detectors: [
        {
          check: "reentrancy-eth",
          impact: "High",
          confidence: "Medium",
          description: "Reentrancy",
          elements: [
            {
              type: "contract",
              name: "A",
              source_mapping: { filename_relative: "contracts/A.sol", lines: [1] },
            },
          ],
        },
      ],
    }),
    255,
    "unreadable_output",
  ],
  ["explicit empty at exit 255", empty, 255, "tool_error"],
  ["findings at exit 0", output({ detectors: chainVault }), 0, "tool_error"],
];

it.each(failedOutputs)(
  "[C-009] %s persists a failed scan",
  async (_label, data, exitCode, failureReason) => {
    const evidence = await newEvidence();
    const { sandbox } = sandboxFor(evidence, data, { ...cleanSlitherRun, exitCode });
    const result = await service.runSlither(ctx, sandbox, evidence);
    expect(result).toEqual({
      scanId: expect.any(String) as unknown,
      status: "failed",
      failureReason,
      findingCounts: zero,
    });
    expect(await getScan(evidence)).toMatchObject({
      status: result.status,
      failureReason,
      findingCounts: zero,
      id: result.scanId,
      finishedAt: expect.any(Date) as unknown,
    });
    // A failed scan keeps no observations.
    expect(
      await fixtureDatabase.db
        .select()
        .from(findingObservations)
        .where(eq(findingObservations.scanId, result.scanId)),
    ).toHaveLength(0);
  },
);

it("[AC-M4.1.F01-01] two concurrent deliveries run Slither once and store one set of observations", async () => {
  const evidence = await newEvidence();
  const first = sandboxFor(evidence, output({ detectors: realChainVault }), {
    ...cleanSlitherRun,
    exitCode: 255,
  });
  const second = sandboxFor(evidence, output({ detectors: realChainVault }), {
    ...cleanSlitherRun,
    exitCode: 255,
  });
  const settled = await Promise.allSettled([
    service.runSlither(ctx, first.sandbox, evidence),
    service.runSlither(ctx, second.sandbox, evidence),
  ]);
  expect(settled.some((entry) => entry.status === "fulfilled")).toBe(true);
  expect(first.run.mock.calls.length + second.run.mock.calls.length).toBe(1);
  const scan = await getScan(evidence);
  if (!scan) throw new Error("Expected a scan");
  const stored = await fixtureDatabase.db
    .select()
    .from(findingObservations)
    .where(eq(findingObservations.scanId, scan.id));
  expect(stored).toHaveLength(realChainVault.length);
  expect(scan.findingCounts).toEqual({
    high: 1,
    medium: 2,
    low: 1,
    informational: 4,
    optimization: 0,
  });
});

it("[AC-M4.1.F01-02] timeout wins over valid output and replays the persisted failure", async () => {
  const evidence = await newEvidence();
  const { sandbox, run, read, versions } = sandboxFor(evidence, empty, {
    ...cleanSlitherRun,
    timedOut: true,
  });
  const outcome = await service.runSlither(ctx, sandbox, evidence);
  expect(outcome).toMatchObject({
    status: "failed",
    failureReason: "timeout",
    findingCounts: zero,
  });
  expect(await getScan(evidence)).toMatchObject({
    id: outcome.scanId,
    status: "failed",
    failureReason: "timeout",
    findingCounts: zero,
    startedAt: expect.any(Date) as unknown,
    finishedAt: expect.any(Date) as unknown,
  });
  sandbox.close();
  expect(await service.runSlither(ctx, sandbox, evidence)).toEqual(outcome);
  expect(run).toHaveBeenCalledTimes(1);
  expect(versions).toHaveBeenCalledTimes(1);
  expect(read).not.toHaveBeenCalled();
});

it.each([
  ["runTool arguments", "M1_SANDBOX_ARGS_REJECTED"],
  ["workspace file closure", "M1_SANDBOX_CLOSED"],
] as const)("[C-009] classifies rejected %s as tool error", async (source, code) => {
  const evidence = await newEvidence();
  const { sandbox, run, read } = sandboxFor(evidence, empty);
  (source === "runTool arguments" ? run : read).mockRejectedValueOnce(new SandboxError(code));
  expect(await service.runSlither(ctx, sandbox, evidence)).toMatchObject({
    status: "failed",
    failureReason: "tool_error",
    findingCounts: zero,
  });
});

it("[C-009] rejects oversized bytes returned by a nonconforming provider", async () => {
  const evidence = await newEvidence();
  const { sandbox, read } = sandboxFor(evidence, empty);
  read.mockResolvedValueOnce(new Uint8Array(SLITHER_OUTPUT_MAX_BYTES + 1));
  expect(await service.runSlither(ctx, sandbox, evidence)).toMatchObject({
    status: "failed",
    failureReason: "unreadable_output",
    findingCounts: zero,
  });
});

it("[AC-M4.1.F01-01] rejects unauthorized, mismatched and premature calls before sandbox access", async () => {
  const evidence = await newEvidence();
  const { sandbox, versions, run, read } = sandboxFor(evidence, empty);
  await expect(
    service.runSlither(userCtx(fx.user.developer.id), sandbox, evidence),
  ).rejects.toHaveProperty("code", "M5_FORBIDDEN");
  await expect(
    service.runSlither(
      { ...ctx, actor: { kind: "system", component: "m1.orphan-sweeper" } },
      sandbox,
      evidence,
    ),
  ).rejects.toHaveProperty("code", "M5_FORBIDDEN");
  const noProject = {
    actor: ctx.actor,
    organizationId: ctx.organizationId,
    correlationId: ctx.correlationId,
  };
  for (const [context, input] of [
    [noProject, evidence],
    [{ ...ctx, projectId: fixtureRuns.other.projectId }, evidence],
    [ctx, { ...evidence, branch: "main" }],
    [ctx, { ...evidence, commitSha: run128Evidence.commitSha }],
    [ctx, { ...evidence, runId: fixtureRuns.other.runId }],
  ] as const) {
    await expect(service.runSlither(context, sandbox, input)).rejects.toHaveProperty(
      "code",
      "PLATFORM_NOT_FOUND",
    );
  }
  const premature = await newEvidence(false);
  const prematureSandbox = sandboxFor(premature, empty);
  await expect(service.runSlither(ctx, prematureSandbox.sandbox, premature)).rejects.toHaveProperty(
    "code",
    "PLATFORM_NOT_FOUND",
  );
  expect(prematureSandbox.versions).not.toHaveBeenCalled();
  expect(await getScan(premature)).toBeUndefined();
  expect(versions).not.toHaveBeenCalled();
  expect(run).not.toHaveBeenCalled();
  expect(read).not.toHaveBeenCalled();
  expect(await getScan(evidence)).toBeUndefined();
});

it("[AC-M4.1.F01-01] rechecks archived project state before sandbox access", async () => {
  const evidence = await newEvidence();
  const { sandbox, versions } = sandboxFor(evidence, empty);
  await fixtureDatabase.withTransaction((tx) =>
    setGovernanceFixtureArchived(tx, evidence.projectId, new Date()),
  );
  try {
    await expect(service.runSlither(ctx, sandbox, evidence)).rejects.toHaveProperty(
      "reason",
      "PROJECT_ARCHIVED",
    );
    expect(versions).not.toHaveBeenCalled();
    expect(await getScan(evidence)).toBeUndefined();
  } finally {
    await fixtureDatabase.withTransaction((tx) =>
      setGovernanceFixtureArchived(tx, evidence.projectId, null),
    );
  }
});

it("[AC-M4.1.F01-01] does not replay a scan from another project or an incompatible revision", async () => {
  const evidence = await newEvidence();
  const { sandbox, versions, run, read } = sandboxFor(evidence, empty);
  await fixtureDatabase.db.insert(securityScans).values({
    runId: evidence.runId,
    projectId: fixtureRuns.other.projectId,
    branch: evidence.branch,
    commitSha: evidence.commitSha,
    status: "succeeded",
    finishedAt: sql`now()`,
  });
  await expect(service.runSlither(ctx, sandbox, evidence)).rejects.toHaveProperty(
    "code",
    "PLATFORM_NOT_FOUND",
  );
  const incompatible = await newEvidence();
  await fixtureDatabase.db.insert(securityScans).values({
    runId: incompatible.runId,
    projectId: incompatible.projectId,
    branch: "other-branch",
    commitSha: incompatible.commitSha,
    status: "succeeded",
    finishedAt: sql`now()`,
  });
  const other = sandboxFor(incompatible, empty);
  await expect(service.runSlither(ctx, other.sandbox, incompatible)).rejects.toHaveProperty(
    "code",
    "PLATFORM_NOT_FOUND",
  );
  for (const spy of [versions, run, read, other.versions, other.run, other.read]) {
    expect(spy).not.toHaveBeenCalled();
  }
});

it("[C-009] commits the running claim before tool execution and executes only once concurrently", async () => {
  const evidence = await newEvidence();
  const { promise: started, resolve: signalStarted } = Promise.withResolvers<void>();
  const { promise: release, resolve: releaseTool } = Promise.withResolvers<void>();
  const a = sandboxFor(evidence, empty);
  const b = sandboxFor(evidence, empty);
  for (const { run } of [a, b]) {
    const execute = run.getMockImplementation()!;
    run.mockImplementation(async (...args) => {
      signalStarted();
      await release;
      return execute(...args);
    });
  }
  const invocations = [a, b].map(({ sandbox }) => service.runSlither(ctx, sandbox, evidence));
  const settled = Promise.allSettled(invocations);
  try {
    // The loser may reject before the winner's tool starts; only the tool starting is awaited.
    await started;
    expect(await getScan(evidence)).toMatchObject({
      status: "running",
      failureReason: null,
      finishedAt: null,
      findingCounts: zero,
      toolVersion: "recorded-version",
      startedAt: expect.any(Date) as unknown,
    });
    const duplicate = Promise.race(invocations);
    await expect(duplicate).rejects.toBeInstanceOf(NonRetryableJobError);
    await expect(duplicate).rejects.toHaveProperty("code", "PLATFORM_INTERNAL_ERROR");
  } finally {
    releaseTool();
    await settled;
  }
  expect(a.run.mock.calls.length + b.run.mock.calls.length).toBe(1);
  expect(a.versions.mock.calls.length + b.versions.mock.calls.length).toBe(1);
  expect((await settled).map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
});

it("[C-009] compare-and-set returns terminal evidence from the competing writer", async () => {
  const evidence = await newEvidence();
  const { sandbox, run } = sandboxFor(evidence, empty);
  run.mockImplementationOnce(async () => {
    await fixtureDatabase.db
      .update(securityScans)
      .set({ status: "failed", failureReason: "tool_error", finishedAt: sql`now()` })
      .where(eq(securityScans.runId, evidence.runId));
    return cleanSlitherRun;
  });
  const result = await service.runSlither(ctx, sandbox, evidence);
  expect(result).toMatchObject({
    status: "failed",
    failureReason: "tool_error",
    findingCounts: zero,
  });
  expect(await getScan(evidence)).toMatchObject({ id: result.scanId, status: "failed" });
});

it("[C-009] persistence failure after execution leaves a claim that cannot resume", async () => {
  const evidence = await newEvidence();
  const { sandbox, run, read, versions } = sandboxFor(evidence, empty);
  // The successful path finishes inside one transaction, so the fault is injected there: only a
  // transaction opened after Slither ran fails (earlier ones belong to the run evidence reads).
  const original = database.withTransaction.bind(database);
  const update = vi.spyOn(database, "withTransaction").mockImplementation((operation) => {
    if (run.mock.calls.length > 0) throw new Error("fixture database fault");
    return original(operation);
  });
  try {
    await expect(service.runSlither(ctx, sandbox, evidence)).rejects.toMatchObject({
      code: "PLATFORM_UNAVAILABLE",
      dependency: "database",
    });
  } finally {
    update.mockRestore();
  }
  expect(await getScan(evidence)).toMatchObject({ status: "running", finishedAt: null });
  const replay = service.runSlither(ctx, sandbox, evidence);
  await expect(replay).rejects.toBeInstanceOf(NonRetryableJobError);
  await expect(replay).rejects.toMatchObject({
    code: "PLATFORM_INTERNAL_ERROR",
    message: "Slither scan already has a running claim.",
  });
  expect(await getScan(evidence)).toMatchObject({ status: "running", finishedAt: null });
  expect(run).toHaveBeenCalledTimes(1);
  expect(versions).toHaveBeenCalledTimes(1);
  expect(read).toHaveBeenCalledTimes(1);
});

it("[C-009] a sandbox infrastructure outage preserves the interrupted claim", async () => {
  const evidence = await newEvidence();
  const { sandbox, run, read } = sandboxFor(evidence, empty);
  run.mockRejectedValueOnce(new UnavailableError("docker"));
  await expect(service.runSlither(ctx, sandbox, evidence)).rejects.toMatchObject({
    code: "PLATFORM_UNAVAILABLE",
    dependency: "docker",
  });
  expect(await getScan(evidence)).toMatchObject({ status: "running", finishedAt: null });
  expect(read).not.toHaveBeenCalled();
});
