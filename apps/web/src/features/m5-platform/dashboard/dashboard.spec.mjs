// Tests for the project dashboard (#294 / P-50). Run with
// `node --import ../../../components/register-test-modules.mjs --test` (see apps/web package.json).
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { URL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const stubs = new URL("./test-stubs.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/link" || specifier === "next/navigation") {
      return { url: stubs, shortCircuit: true };
    }
    if (specifier.startsWith(".") && !/\.\w+$/.test(specifier)) {
      for (const extension of [".ts", ".tsx"]) {
        try {
          return nextResolve(specifier + extension, context);
        } catch {
          /* try the next extension */
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const { DashboardView } = await import("#m5/dashboard");
const {
  UnreadableDashboardError,
  contractLabel,
  environmentCards,
  formatConfirmedDay,
  parseDashboard,
  runCounts,
  shortAddress,
} = await import("./dashboard.ts");
const { ApiResponseError } = await import("#api/response-error");

const PM = "0190f000-0000-7000-8000-0000000000a1";
const RUN_ID = "0190f000-0000-7000-8000-0000000000e1";

const run = (runNumber, over = {}) => ({
  runId: `0190f000-0000-7000-8000-0000000001${String(runNumber).padStart(2, "0")}`,
  projectId: "p1",
  runNumber,
  status: "finished",
  outcome: "passed",
  branch: "main",
  commitSha: `${String(runNumber).padStart(7, "0")}aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa`,
  trigger: "push",
  triggeredByUserId: null,
  createdAt: "2026-10-27T10:00:00.000Z",
  finishedAt: "2026-10-27T10:05:00.000Z",
  durationMs: 300000,
  ...over,
});
const source = {
  repositoryId: "r1",
  repoFullName: "chainops-team/chainvault",
  defaultBranch: "main",
  releaseBranch: "main",
  status: "connected",
  lastError: null,
  installationStatus: "connected",
};
const event = (over = {}) => ({
  id: "0190f000-0000-7000-8000-000000000001",
  occurredAt: "2026-10-27T14:32:01.000Z",
  actor: { kind: "user", userId: PM, displayName: "Priya Perera" },
  action: "m4.run.approved",
  resource: { type: "run", id: RUN_ID },
  correlationId: "c0",
  ...over,
});
const ok = (data) => ({ status: "ok", data });
const unavailable = (code = "PLATFORM_INTERNAL_ERROR") => ({
  status: "unavailable",
  code,
  correlationId: "corr-123",
});
const body = (over = {}) => ({
  projectId: "p1",
  generatedAt: "2026-10-27T14:40:00.000Z",
  pipeline: ok({ latestRuns: [], source: null }),
  governance: unavailable("PLATFORM_UNAVAILABLE"),
  deployments: ok({ latestDeploymentPerEnvironment: [], latestReleases: [] }),
  monitoring: unavailable("PLATFORM_UNAVAILABLE"),
  recentActivity: ok([]),
  ...over,
});
const dashboard = (over) => parseDashboard(body(over));

const noop = () => {};
const view = (props) =>
  renderToStaticMarkup(
    createElement(DashboardView, {
      orgSlug: "acme",
      projectId: "p1",
      error: null,
      onRetry: noop,
      ...props,
    }),
  );
const apiError = (status, code) =>
  new ApiResponseError(
    { status, code, detail: "No.", correlationId: "c1" },
    new globalThis.Response(null, { status }),
  );
const project = { id: "p1", name: "ChainVault", framework: "Hardhat", lifecycle: "active" };

const fiveRuns = [
  run(132, { status: "queued", outcome: null, finishedAt: null, durationMs: null }),
  run(131, { status: "running", outcome: null, finishedAt: null, durationMs: null }),
  run(130, { outcome: "policy_blocked" }),
  run(129, { outcome: "execution_error", createdAt: "2026-10-26T09:00:00.000Z" }),
  run(128),
];

test("[AC-P-50] the numbers match the runs list: one row per run, newest first, with their status", () => {
  const html = view({
    project,
    data: dashboard({ pipeline: ok({ latestRuns: fiveRuns, source }) }),
  });
  const recent = html.slice(html.indexOf('id="dashboard-runs"'));
  const numbers = [...recent.matchAll(/>#(\d+)</g)].map((match) => Number(match[1]));
  assert.deepEqual(numbers.slice(0, 5), [132, 131, 130, 129, 128]);
  for (const label of ["Queued", "Running", "Policy blocked", "Execution error", "Passed"]) {
    assert.ok(recent.includes(label), label);
  }
  assert.match(recent, /href="\/orgs\/acme\/projects\/p1\/build\/runs\/132"/);
  assert.match(recent, />26 Oct 2026</);
  assert.match(html, /1 running · 1 queued/);
  assert.deepEqual(
    runCounts(
      dashboard({ pipeline: ok({ latestRuns: fiveRuns, source }) }).pipeline.data.latestRuns,
    ),
    {
      running: 1,
      queued: 1,
    },
  );
});

test("[AC-P-50] happening now shows only runs that are not finished", () => {
  const html = view({
    project,
    data: dashboard({ pipeline: ok({ latestRuns: fiveRuns, source }) }),
  });
  const now = html.slice(html.indexOf('id="dashboard-now"'), html.indexOf('id="dashboard-health"'));
  assert.match(now, /Run #132/);
  assert.match(now, /Run #131/);
  assert.doesNotMatch(now, /Run #130/);
});

test("[AC-P-50] a new project shows empty states, not errors", () => {
  const html = view({ project, data: dashboard() });
  assert.match(html, /No run is running or queued\./);
  assert.match(html, /No runs yet\./);
  assert.match(html, /No activity yet\./);
  assert.match(html, /No repository connected/);
  assert.doesNotMatch(html, /role="alert"/);
});

test("[AC-#294] one failing summary shows a partial error, not a blank page", () => {
  const html = view({
    project,
    data: dashboard({
      pipeline: unavailable(),
      recentActivity: ok([event()]),
    }),
  });
  assert.match(html, /Pipeline status is unavailable right now\./);
  assert.match(html, /Recent runs is unavailable right now\./);
  assert.match(html, /Reference: corr-123/);
  // The healthy card still renders its data.
  assert.match(html, /Run approved/);
  assert.match(html, /Priya Perera/);
  // The page itself is still there.
  assert.match(html, />ChainVault<\/h1>/);
});

test("[AC-#294] a failed section offers a retry", () => {
  const html = view({ project, data: dashboard({ pipeline: unavailable() }) });
  assert.match(html, /Try again/);
});

test("[AC-#294] a member without audit.view sees a plain note, not an error", () => {
  const html = view({
    project,
    data: dashboard({ recentActivity: unavailable("M5_FORBIDDEN") }),
  });
  assert.match(html, /shown to the project manager and organization admins/);
  assert.doesNotMatch(html, /Recent activity is unavailable right now/);
});

test("[AC-P-50] recent activity links to what it can and to the audit trail", () => {
  const deployment = "0190f000-0000-7000-8000-0000000000d1";
  const html = view({
    project,
    data: dashboard({
      recentActivity: ok([
        event({
          action: "m2.deployment.requested",
          resource: { type: "deployment", id: deployment },
        }),
      ]),
    }),
  });
  assert.match(html, /Deployment requested/);
  assert.match(html, new RegExp(`href="/orgs/acme/projects/p1/deployments/${deployment}"`));
  assert.match(html, /href="\/orgs\/acme\/projects\/p1\/audit"/);
});

test("[AC-P-50] the header shows the project, its repository and the GitHub connection", () => {
  const html = view({
    project,
    data: dashboard({ pipeline: ok({ latestRuns: [], source }) }),
  });
  assert.match(html, />ChainVault<\/h1>/);
  assert.match(html, /chainops-team\/chainvault · Hardhat · main/);
  assert.match(html, /GitHub connected/);
  const broken = view({
    project,
    data: dashboard({
      pipeline: ok({ latestRuns: [], source: { ...source, installationStatus: "disconnected" } }),
    }),
  });
  assert.match(broken, /GitHub disconnected/);
});

test("[AC-P-50] the page still opens before the project list has loaded", () => {
  const html = view({ project: undefined, data: dashboard() });
  assert.match(html, />Project<\/h1>/);
});

test("[AC-#294] loading, a failed request and lost access", () => {
  assert.match(view({ data: undefined }), /Loading the dashboard/);
  assert.match(
    view({ data: undefined, error: apiError(503, "PLATFORM_UNAVAILABLE") }),
    /Try again/,
  );
  // Access lost while data is on screen: the data goes, not just a banner.
  const lost = view({ data: dashboard(), error: apiError(404, "PLATFORM_NOT_FOUND") });
  assert.doesNotMatch(lost, /No runs yet/);
  // A refresh that fails keeps the last result and says so.
  const stale = view({
    project,
    data: dashboard(),
    error: apiError(503, "PLATFORM_UNAVAILABLE"),
  });
  assert.match(stale, /Could not refresh\. Showing the last result\./);
  assert.match(stale, /No runs yet/);
});

test("[AC-#294] a body in another shape is unreadable, not half shown", () => {
  assert.throws(() => parseDashboard(null), UnreadableDashboardError);
  assert.throws(() => parseDashboard([]), UnreadableDashboardError);
  assert.throws(() => parseDashboard({ ...body(), generatedAt: 5 }), UnreadableDashboardError);
});

test("[AC-#294] [R294-07] one section in another shape is that section's unavailable card, not a blank page", () => {
  const parsed = parseDashboard(
    body({
      pipeline: { status: "maybe" },
      recentActivity: ok("nope"),
      deployments: ok({
        latestDeploymentPerEnvironment: [{ status: "bogus" }],
        latestReleases: [],
      }),
    }),
  );
  for (const section of [parsed.pipeline, parsed.recentActivity, parsed.deployments]) {
    assert.equal(section.status, "unavailable");
    assert.equal(section.code, "PLATFORM_INTERNAL_ERROR");
  }
  const bad = parseDashboard(
    body({ pipeline: ok({ latestRuns: [{ runNumber: "x" }], source: null }) }),
  );
  assert.equal(bad.pipeline.status, "unavailable");
  // The page still renders; each unreadable section says so on its own card.
  const html = view({ project, data: parsed });
  assert.match(html, />ChainVault<\/h1>/);
  assert.match(html, /Pipeline status is unavailable right now\./);
  assert.match(html, /Deployed now is unavailable right now\./);
  assert.doesNotMatch(html, /Reference:/);
});

test("[AC-#294] sections whose cards are not built yet do not break the parser", () => {
  const parsed = parseDashboard(
    body({ governance: ok({ pendingApprovalCount: 2 }), monitoring: ok({ anything: true }) }),
  );
  assert.equal(parsed.pipeline.status, "ok");
  assert.equal("governance" in parsed, false);
});

// ---- Deployed now (#294 part 2, Figma 6437:20698) ----
const ENV_LOCAL = "0190f000-0000-7000-8000-0000000000b1";
const ENV_SEPOLIA = "0190f000-0000-7000-8000-0000000000b2";
const ATTEMPT_OLD = "0190f000-0000-7000-8000-0000000000c1";
const ATTEMPT_NEW = "0190f000-0000-7000-8000-0000000000c2";
const ADDRESS = "0x7b6e0000000000000000000000000000000d2d44";

const environments = [
  { id: ENV_LOCAL, name: "Local", network: "local_hardhat", connectionStatus: "reachable" },
  { id: ENV_SEPOLIA, name: "Sepolia", network: "sepolia", connectionStatus: "reachable" },
];
const attempt = (over = {}) => ({
  deploymentAttemptId: ATTEMPT_OLD,
  environmentId: ENV_SEPOLIA,
  runId: RUN_ID,
  contractName: "Escrow",
  status: "confirmed",
  stage: null,
  failureReason: null,
  // Shared-Enums #44: empty until confirmed, then sync_pending, registered or sync_failed.
  registrySyncStatus: "registered",
  requestedAt: "2026-10-22T09:00:00.000Z",
  ...over,
});
const release = (over = {}) => ({
  registryEntryId: "0190f000-0000-7000-8000-0000000000f1",
  deploymentAttemptId: ATTEMPT_OLD,
  runId: RUN_ID,
  artifactId: "0190f000-0000-7000-8000-0000000000f2",
  environmentId: ENV_SEPOLIA,
  network: "sepolia",
  contractName: "Escrow",
  txHash: "0xabc",
  contractAddress: ADDRESS,
  deployBlockNumber: "9007199254740993",
  confirmedAt: "2026-10-22T09:30:00.000Z",
  version: 3,
  lifecycle: "active",
  requestedByUserId: PM,
  ...over,
});
const summary = (attempts, releases) => ({
  latestDeploymentPerEnvironment: attempts,
  latestReleases: releases.map((entry) => ({ environmentId: entry.environmentId, release: entry })),
});
const deployed = (attempts, releases) => ok(summary(attempts, releases));
const deployedSection = (html) =>
  html.slice(html.indexOf('id="dashboard-deployed"'), html.indexOf('id="dashboard-runs"'));

test("[AC-P-50] every environment gets a card, joined to M2 by environment ID", () => {
  const html = view({
    project,
    environments,
    data: dashboard({ deployments: deployed([attempt()], [release()]) }),
  });
  const section = deployedSection(html);
  assert.match(section, /Deployed now/);
  assert.match(section, /What is confirmed on each environment/);
  // Sepolia: the current release, its short address and its confirmation day.
  const sepolia = section.slice(section.indexOf(`id="dashboard-env-${ENV_SEPOLIA}"`));
  assert.match(sepolia, /Escrow v3/);
  assert.match(sepolia, /0x7b6e…2d44/);
  assert.match(sepolia, new RegExp(`title="${ADDRESS}"`));
  assert.match(sepolia, /22 Oct 2026/);
  assert.match(sepolia, /Confirmed/);
  assert.match(sepolia, /href="\/orgs\/acme\/projects\/p1\/registry"/);
  assert.match(sepolia, /href="\/orgs\/acme\/projects\/p1\/deployments"/);
  // Local has nothing yet: an honest empty card with the way to the first deployment.
  const local = section.slice(
    section.indexOf(`id="dashboard-env-${ENV_LOCAL}"`),
    section.indexOf(`id="dashboard-env-${ENV_SEPOLIA}"`),
  );
  assert.match(local, />Local</);
  assert.match(local, /No confirmed deployment yet/);
  assert.match(local, /Local Hardhat/);
  assert.match(local, /href="\/orgs\/acme\/projects\/p1\/deployments\/new"/);
  assert.match(local, /href="\/orgs\/acme\/projects\/p1\/environments"/);
  assert.doesNotMatch(local, /0x/);
});

test("[AC-P-50] a newer attempt that did not confirm shows by its own status, next to what is live", () => {
  const html = view({
    project,
    environments,
    data: dashboard({
      deployments: deployed(
        [
          attempt({
            deploymentAttemptId: ATTEMPT_NEW,
            status: "failed",
            failureReason: "reverted",
            registrySyncStatus: null,
            requestedAt: "2026-10-23T09:00:00.000Z",
          }),
        ],
        [release()],
      ),
    }),
  });
  const sepolia = deployedSection(html).slice(
    deployedSection(html).indexOf(`id="dashboard-env-${ENV_SEPOLIA}"`),
  );
  // The old release is still what is deployed; the failed attempt is shown, never hidden.
  assert.match(sepolia, /Escrow v3/);
  assert.match(sepolia, /Latest attempt/);
  assert.match(sepolia, /Failed/);
  assert.match(sepolia, new RegExp(`href="/orgs/acme/projects/p1/deployments/${ATTEMPT_NEW}"`));
  // The confirmed attempt behind the release adds no second row.
  const same = view({
    project,
    environments,
    data: dashboard({ deployments: deployed([attempt()], [release()]) }),
  });
  assert.doesNotMatch(same, /Latest attempt/);
});

test("[AC-P-50] an environment with only a failed attempt says nothing is confirmed", () => {
  const html = view({
    project,
    environments,
    data: dashboard({
      deployments: deployed(
        [attempt({ status: "failed", failureReason: "reverted", registrySyncStatus: null })],
        [],
      ),
    }),
  });
  const sepolia = deployedSection(html).slice(
    deployedSection(html).indexOf(`id="dashboard-env-${ENV_SEPOLIA}"`),
  );
  assert.match(sepolia, /No confirmed deployment yet/);
  assert.match(sepolia, /Latest attempt/);
  assert.match(sepolia, /Failed/);
  assert.doesNotMatch(sepolia, /Escrow v/);
});

const sepoliaCard = (html) =>
  deployedSection(html).slice(deployedSection(html).indexOf(`id="dashboard-env-${ENV_SEPOLIA}"`));

test("[AC-P-50] [R294-09] a first deployment confirmed on the network but not in the Registry yet is not 'no deployment'", () => {
  const html = view({
    project,
    environments,
    data: dashboard({
      deployments: deployed([attempt({ registrySyncStatus: "sync_pending" })], []),
    }),
  });
  const sepolia = sepoliaCard(html);
  assert.doesNotMatch(sepolia, /No confirmed deployment yet/);
  assert.match(sepolia, /Confirmed on the network; the Registry entry is not written yet/);
  assert.match(sepolia, /Latest attempt/);
  assert.match(sepolia, /Sync Pending/);
  assert.match(sepolia, new RegExp(`href="/orgs/acme/projects/p1/deployments/${ATTEMPT_OLD}"`));
  // A deployment exists, so the card offers the Registry and the history, not "New deployment".
  assert.match(sepolia, />Registry →</);
  assert.match(sepolia, />Deployment history →</);
  assert.doesNotMatch(sepolia, /New deployment/);
  // The health card says the same thing, so the page no longer contradicts itself.
  assert.match(html, /Latest: Sepolia · Escrow/);
});

test("[AC-P-50] [R294-09] a Registry write that failed is said, not hidden", () => {
  const html = view({
    project,
    environments,
    data: dashboard({
      deployments: deployed([attempt({ registrySyncStatus: "sync_failed" })], []),
    }),
  });
  const sepolia = sepoliaCard(html);
  assert.match(sepolia, /Confirmed on the network; the Registry write failed/);
  assert.match(sepolia, /Sync Failed/);
  assert.doesNotMatch(sepolia, /No confirmed deployment yet/);
});

test("[AC-P-50] [R294-09] the live release stays, and a newer confirmed attempt waiting for the Registry shows next to it", () => {
  const html = view({
    project,
    environments,
    data: dashboard({
      deployments: deployed(
        [
          attempt({
            deploymentAttemptId: ATTEMPT_NEW,
            registrySyncStatus: "sync_pending",
            requestedAt: "2026-10-23T09:00:00.000Z",
          }),
        ],
        [release({ version: 2 })],
      ),
    }),
  });
  const sepolia = sepoliaCard(html);
  assert.match(sepolia, /Escrow v2/);
  assert.doesNotMatch(sepolia, /Escrow v3/);
  assert.match(sepolia, /Latest attempt/);
  assert.match(sepolia, /Sync Pending/);
  assert.match(sepolia, new RegExp(`href="/orgs/acme/projects/p1/deployments/${ATTEMPT_NEW}"`));
  // The wait line is for an environment with no release; this one has one.
  assert.doesNotMatch(sepolia, /Confirmed on the network/);
});

test("[AC-P-50] a registered attempt with no Active release (superseded or network reset) adds no wait text", () => {
  const html = view({
    project,
    environments,
    data: dashboard({
      deployments: deployed([attempt({ registrySyncStatus: "registered" })], []),
    }),
  });
  const sepolia = sepoliaCard(html);
  assert.match(sepolia, /No confirmed deployment yet/);
  assert.doesNotMatch(sepolia, /Latest attempt/);
  assert.doesNotMatch(sepolia, /Confirmed on the network/);
});

test("[AC-P-50] the cards still show when the environment list could not be read", () => {
  const html = view({
    project,
    environments: undefined,
    data: dashboard({ deployments: deployed([attempt()], [release()]) }),
  });
  const section = deployedSection(html);
  // Named after the network M2 reports, with no connection badge to invent.
  assert.match(section, />Sepolia</);
  assert.match(section, /Escrow v3/);
  assert.doesNotMatch(section, /Reachable/);
});

test("[AC-#294] a project with no environments says so and links to Environments", () => {
  const html = view({
    project,
    environments: [],
    data: dashboard({ deployments: deployed([], []) }),
  });
  const section = deployedSection(html);
  assert.match(section, /No environments yet/);
  assert.match(section, /href="\/orgs\/acme\/projects\/p1\/environments"/);
  assert.doesNotMatch(section, /role="alert"/);
});

test("[AC-#294] deployments that failed to load show a retry on their own card only", () => {
  const html = view({
    project,
    environments,
    data: dashboard({
      pipeline: ok({ latestRuns: [run(7)], source }),
      deployments: unavailable("PLATFORM_UNAVAILABLE"),
    }),
  });
  const section = deployedSection(html);
  assert.match(section, /Deployed now is unavailable right now\./);
  assert.match(section, /Reference: corr-123/);
  assert.match(section, /Try again/);
  assert.match(html, /Deployment status is unavailable\./);
  // The other cards keep their data.
  assert.match(html, /Recent runs[\s\S]*#7/);
  assert.match(html, />ChainVault<\/h1>/);
});

test("[AC-P-50] the health card shows the newest deployment attempt with its status", () => {
  const html = view({
    project,
    environments,
    data: dashboard({
      deployments: deployed(
        [
          attempt({ environmentId: ENV_LOCAL, requestedAt: "2026-10-20T09:00:00.000Z" }),
          attempt({
            deploymentAttemptId: ATTEMPT_NEW,
            status: "pending",
            registrySyncStatus: null,
            requestedAt: "2026-10-23T09:00:00.000Z",
          }),
        ],
        [],
      ),
    }),
  });
  const health = html.slice(html.indexOf('id="dashboard-health"'), html.indexOf("Deployed now"));
  assert.match(health, /Deployments/);
  assert.match(health, /Latest: Sepolia · Escrow/);
  assert.match(health, /Pending/);
  assert.match(health, /href="\/orgs\/acme\/projects\/p1\/deployments"/);
  const none = view({ project, environments, data: dashboard({ deployments: deployed([], []) }) });
  assert.match(none, /No deployments yet\./);
});

test("[AC-#294] deployments parse: a block number stays text, a missing release is dropped", () => {
  const parsed = dashboard({
    deployments: ok({
      latestDeploymentPerEnvironment: [attempt()],
      latestReleases: [
        { environmentId: ENV_SEPOLIA, release: release() },
        { environmentId: ENV_LOCAL, release: null },
      ],
    }),
  });
  assert.equal(parsed.deployments.status, "ok");
  assert.equal(parsed.deployments.data.latestReleases.length, 1);
  assert.equal(parsed.deployments.data.latestReleases[0].version, 3);
  assert.equal(parsed.deployments.data.latestDeployments[0].status, "confirmed");
  // The block number and the transaction hash are not read at all: nothing to turn into a number.
  assert.equal("deployBlockNumber" in parsed.deployments.data.latestReleases[0], false);
});

test("[AC-#294] [R294-09] the Registry sync status is read; an unknown value is that section's unavailable card", () => {
  const read = dashboard({
    deployments: deployed(
      [
        attempt({ registrySyncStatus: "sync_failed" }),
        attempt({
          deploymentAttemptId: ATTEMPT_NEW,
          environmentId: ENV_LOCAL,
          status: "failed",
          registrySyncStatus: null,
        }),
      ],
      [],
    ),
  });
  assert.deepEqual(
    read.deployments.data.latestDeployments.map((item) => item.registrySyncStatus),
    ["sync_failed", null],
  );
  // "synced" was the wrong fixture value (R294-10); it is not a RegistrySyncStatus.
  const wrong = dashboard({
    deployments: deployed([attempt({ registrySyncStatus: "synced" })], []),
  });
  assert.equal(wrong.deployments.status, "unavailable");
});

test("[AC-#294] the card text helpers", () => {
  assert.equal(contractLabel("Escrow", 3), "Escrow v3");
  assert.equal(shortAddress(ADDRESS), "0x7b6e…2d44");
  assert.equal(shortAddress("0x1234"), "0x1234");
  assert.equal(formatConfirmedDay("2026-10-22T23:59:59.000Z"), "Oct 22, 2026");
  assert.equal(formatConfirmedDay("not a date"), "—");
});

test("[AC-#294] cards: every environment once, M2-only environments after them", () => {
  const orphan = "0190f000-0000-7000-8000-0000000000b3";
  const cards = environmentCards(
    environments,
    parseDashboard(
      body({
        deployments: deployed(
          [attempt(), attempt({ environmentId: orphan, deploymentAttemptId: ATTEMPT_NEW })],
          [release({ environmentId: orphan, network: "local_hardhat" })],
        ),
      }),
    ).deployments.data,
  );
  assert.deepEqual(
    cards.map((card) => card.environmentId),
    [ENV_LOCAL, ENV_SEPOLIA, orphan],
  );
  assert.equal(cards[2].name, "Local Hardhat");
  assert.equal(cards[2].connectionStatus, null);
  assert.equal(cards[0].release, null);
  assert.equal(cards[1].latest.deploymentAttemptId, ATTEMPT_OLD);
});
