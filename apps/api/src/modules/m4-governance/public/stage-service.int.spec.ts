// C-009 Slither and Policy contract for real and stand-in providers.
import { readFileSync } from "node:fs";
import { m1, m4, type CallContext, type ScanFailureReason } from "@chainops/contracts";
import type { INestApplicationContext } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { and, desc, eq, sql } from "drizzle-orm";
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
import { QueueService } from "../../../platform/queue/queue.service.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { NonRetryableJobError, UnavailableError } from "../../../platform/errors/platform.error.js";
import { WorkerModule } from "../../../worker.module.js";
import { SLITHER_OUTPUT_MAX_BYTES } from "../application/slither-output.js";
import type { PolicyRules } from "../domain/policy-rules.schema.js";
import { findingObservations } from "../infra/tables/finding-observations.table.js";
import { policyEvaluations } from "../infra/tables/policy-evaluations.table.js";
import { policyVersions } from "../infra/tables/policy-versions.table.js";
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

const policyContract = defineContractSuite<{
  service: StageService;
  input: m4.PolicyStageInput;
}>("C-009 Policy", (subject) => {
  it("[C-009] evaluatePolicy binds a policy version and returns a decision", async () => {
    const { service, input } = subject();
    const result = await service.evaluatePolicy(ctx, input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.decision).toMatch(/^(allowed|review_required|blocked)$/);
    expect(result.value.policyVersion).toBeGreaterThanOrEqual(1);
  });

  it("[C-009] evaluatePolicy is idempotent per run", async () => {
    const { service, input } = subject();
    const first = await service.evaluatePolicy(ctx, input);
    expect(await service.evaluatePolicy(ctx, input)).toEqual(first);
  });
});

policyContract("stand-in", () => ({
  service: new StageServiceStandIn(),
  input: { evidence, scanId: cleanSlitherResult.scanId },
}));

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

async function newEvidence(ready = true, onMain = false) {
  const number = ++runNumber;
  const runId = await fixtureDatabase.withTransaction(async (tx) => {
    const id = await seedSlitherRun(tx, number, ready);
    if (onMain) {
      // A release run: on main, started by a person, as approval needs.
      await tx.execute(
        sql`UPDATE pipeline.pipeline_runs SET branch = 'main', triggered_by_user_id = ${fx.user.developer.id} WHERE id = ${id}`,
      );
    }
    return id;
  });
  const found = await reader.getEvidence(ctx, runId);
  if (!found.ok) throw new Error("Expected persisted fixture evidence");
  return found.value;
}

/** A run whose scan succeeded with these [detector, impact] results. */
async function scanned(results: ReadonlyArray<readonly [string, string]>, onMain = false) {
  const evidence = await newEvidence(true, onMain);
  const detectors = results.map(([check, impact]) => ({ ...realChainVault[0], check, impact }));
  const { sandbox } = sandboxFor(
    evidence,
    results.length === 0 ? output(summary("3 contracts with 102")) : output({ detectors }),
    { ...cleanSlitherRun, exitCode: results.length === 0 ? 0 : 255 },
  );
  const scan = await service.runSlither(ctx, sandbox, evidence);
  if (scan.status !== "succeeded") throw new Error("Expected a succeeded scan");
  return { evidence, scanId: scan.scanId };
}

/** Appends a newer policy version, as a policy save does. */
async function savePolicy(
  blockOnSeverities: PolicyRules["blockOnSeverities"],
  reviewOnSeverities: PolicyRules["reviewOnSeverities"],
) {
  const [latest] = await fixtureDatabase.db
    .select({ version: policyVersions.version })
    .from(policyVersions)
    .where(eq(policyVersions.projectId, fx.project.chainVault.id))
    .orderBy(desc(policyVersions.version))
    .limit(1);
  const version = (latest?.version ?? 0) + 1;
  const [saved] = await fixtureDatabase.db
    .insert(policyVersions)
    .values({
      projectId: fx.project.chainVault.id,
      version,
      rules: { schemaVersion: 1, blockOnSeverities, reviewOnSeverities, extraRules: [] },
      reevaluatePendingRequested: false,
      createdByUserId: fx.user.developer.id,
    })
    .returning({ id: policyVersions.id });
  return { policyVersionId: saved?.id, policyVersion: version };
}

const evaluationRows = ({ runId }: m1.RunEvidence) =>
  fixtureDatabase.db.select().from(policyEvaluations).where(eq(policyEvaluations.runId, runId));

it.each([
  ["blocked", [["reentrancy-eth", "High"]]],
  ["review_required", [["incorrect-equality", "Medium"]]],
  ["allowed", [["naming-convention", "Informational"]]],
  ["allowed", []],
] as const)(
  "[AC-M4.3.F02-04] records a %s decision with its version, scan and reasons",
  async (decision, results) => {
    const bound = await savePolicy(["high"], ["medium"]);
    const { evidence, scanId } = await scanned(results);
    const result = await service.evaluatePolicy(ctx, { evidence, scanId });
    expect(result).toMatchObject({ ok: true, value: { decision, ...bound } });
    const rows = await evaluationRows(evidence);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      scanId,
      decision,
      trigger: "stage",
      policyVersionId: bound.policyVersionId,
      reasons: result.ok ? result.value.reasons : [],
    });
    expect(rows[0]?.reasons).toHaveLength(decision === "allowed" ? 0 : 1);
  },
);

it("[C-009] keeps the first evaluation when the policy changes before a replay", async () => {
  await savePolicy(["high"], []);
  const input = await scanned([["reentrancy-eth", "High"]]);
  const first = await service.evaluatePolicy(ctx, input);
  await savePolicy([], []);
  expect(await service.evaluatePolicy(ctx, input)).toEqual(first);
  expect(await evaluationRows(input.evidence)).toHaveLength(1);
});

it("[C-009] two concurrent deliveries store one evaluation", async () => {
  await savePolicy(["high"], ["medium"]);
  const input = await scanned([["reentrancy-eth", "High"]]);
  const [first, second] = await Promise.all([
    service.evaluatePolicy(ctx, input),
    service.evaluatePolicy(ctx, input),
  ]);
  expect(second).toEqual(first);
  expect(await evaluationRows(input.evidence)).toHaveLength(1);
});

it("[AC-M4.3.F02-04] missing scan evidence is refused and records nothing", async () => {
  const evidence = await newEvidence();
  const other = await scanned([]);
  for (const scanId of [cleanSlitherResult.scanId, other.scanId]) {
    expect(await service.evaluatePolicy(ctx, { evidence, scanId })).toMatchObject({
      ok: false,
      error: { code: "M4_POLICY_EVIDENCE_MISSING" },
    });
  }
  expect(await evaluationRows(evidence)).toHaveLength(0);
});

it("[AC-M4.3.F02-04] a failed scan or an unfinished Test stage is not evaluated", async () => {
  const failed = await newEvidence();
  const { sandbox } = sandboxFor(failed, "not json");
  const scan = await service.runSlither(ctx, sandbox, failed);
  expect(scan.status).toBe("failed");
  const unfinished = await newEvidence(false);
  for (const input of [
    { evidence: failed, scanId: scan.scanId },
    { evidence: unfinished, scanId: scan.scanId },
  ]) {
    expect(await service.evaluatePolicy(ctx, input)).toMatchObject({
      ok: false,
      error: { code: "M4_POLICY_EVIDENCE_MISSING" },
    });
    expect(await evaluationRows(input.evidence)).toHaveLength(0);
  }
});

it("[C-009] a replay naming another scan is not found", async () => {
  const input = await scanned([]);
  await service.evaluatePolicy(ctx, input);
  await expect(
    service.evaluatePolicy(ctx, { ...input, scanId: cleanSlitherResult.scanId }),
  ).rejects.toMatchObject({ failure: { code: "PLATFORM_NOT_FOUND" } });
});

it("[AC-M4.3.F02-04] an archived project is not evaluated", async () => {
  const input = await scanned([]);
  const projectId = fx.project.chainVault.id;
  await fixtureDatabase.withTransaction((tx) =>
    setGovernanceFixtureArchived(tx, projectId, new Date()),
  );
  try {
    await expect(service.evaluatePolicy(ctx, input)).rejects.toThrow();
    expect(await evaluationRows(input.evidence)).toHaveLength(0);
  } finally {
    await fixtureDatabase.withTransaction((tx) =>
      setGovernanceFixtureArchived(tx, projectId, null),
    );
  }
});

it("[C-009] only the run executor, in the run's project, may evaluate", async () => {
  const input = await scanned([]);
  await expect(service.evaluatePolicy(userCtx(fx.user.developer.id), input)).rejects.toMatchObject({
    code: "M5_FORBIDDEN",
  });
  await expect(
    service.evaluatePolicy({ ...ctx, projectId: fx.org.chainOpsTeam.id as never }, input),
  ).rejects.toMatchObject({ failure: { code: "PLATFORM_NOT_FOUND" } });
  expect(await evaluationRows(input.evidence)).toHaveLength(0);
});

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

policyContract("real", async () => {
  const { evidence, scanId } = await scanned([["reentrancy-eth", "High"]]);
  return { service, input: { evidence, scanId } };
});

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

let queueStarted = false;

// The real Policy stage, then what M1 does with its decision: the outcome (stage-runner.service.ts),
// finalization, the governance read and the deployment gate.
it.each([
  [
    "AC-M4.3.F02-03",
    "blocked",
    [["reentrancy-eth", "High"]],
    "policy_blocked",
    false,
    "POLICY_BLOCKED",
  ],
  [
    "AC-M4.3.F02-02",
    "review_required",
    [["incorrect-equality", "Medium"]],
    "passed",
    true,
    "APPROVAL_PENDING",
  ],
] as const)(
  "[%s] a %s run reaches the right approval state and the gate says why",
  async (_ac, decision, results, outcome, entry, denial) => {
    if (!queueStarted) await app!.get(QueueService).start(); // finalization queues a notification
    queueStarted = true;
    await savePolicy(["high"], ["medium"]);
    const { evidence, scanId } = await scanned(results, true);
    const stage = await service.evaluatePolicy(ctx, { evidence, scanId });
    if (!stage.ok) throw new Error("Expected a policy decision");
    expect(stage.value.decision).toBe(decision);
    const number = runNumber; // the run just seeded
    const governance = app!.get<m4.GovernanceService>(m4.GOVERNANCE_SERVICE, { strict: false });
    const finalized = await fixtureDatabase.withTransaction((tx) =>
      governance.onRunFinalizedInTx(tx, ctx, {
        runId: evidence.runId,
        projectId: evidence.projectId,
        runNumber: number,
        outcome,
        branch: "main",
        triggeredByUserId: fx.user.developer.id,
        policyEvaluationId: stage.value.policyEvaluationId,
      }),
    );
    expect(finalized.approvalEntryCreated).toBe(entry);
    expect(finalized.approvalStatus).toBe(entry ? "pending_approval" : null);

    // M1 commits the outcome in the same transaction as finalization; the read needs it.
    await fixtureDatabase.db.execute(
      sql`UPDATE pipeline.pipeline_runs SET status = 'finished', outcome = ${outcome} WHERE id = ${evidence.runId}`,
    );
    const view = (await governance.getRunGovernance(ctx, [evidence.runId])).get(evidence.runId);
    expect(view).toMatchObject({
      policyDecision: decision,
      policyVersion: stage.value.policyVersion,
    });
    const gate = app!.get<m4.DeploymentGate>(m4.DEPLOYMENT_GATE, { strict: false });
    const checked = await gate.checkRunForTarget(userCtx(fx.user.developer.id), {
      runId: evidence.runId,
      targetNetwork: "sepolia",
    });
    expect(checked).toMatchObject({ ok: true, value: { allowed: false } });
    expect(checked.ok && checked.value.denialReasons.map((reason) => reason.code)).toContain(
      denial,
    );
  },
);
