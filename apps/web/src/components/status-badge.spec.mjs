import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { URL } from "node:url";
import * as contracts from "@chainops/contracts";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { StatusBadge } from "#ui/status-badge";
import { getStatusPresentation, statusBadges } from "#ui/status-badge-map";

const catalogue = readFileSync(
  new URL("../../../../docs/predev/03-Shared-Data/Shared-Enums-and-States.md", import.meta.url),
  "utf8",
);

const scope = {
  invitationStatus: 3,
  projectLifecycle: 4,
  organizationLifecycle: 5,
  runStatus: 13,
  runOutcome: 14,
  stageStatus: 17,
  connectionStatus: 20,
  environmentConnectionStatus: 22,
  webhookDeliveryResult: 23,
  walletStatus: 24,
  policyDecision: 26,
  approvalStatus: 28,
  approvalSource: 29,
  approvalDecision: 30,
  findingSeverity: 33,
  findingPresence: 35,
  scanStatus: 36,
  deploymentStatus: 39,
  deploymentStage: 40,
  receiptStatus: 42,
  registryStatus: 43,
  registrySyncStatus: 44,
  watcherState: 45,
  watcherFailureStatus: 47,
  alertState: 48,
  alertSeverity: 49,
};

function catalogueLabels(number) {
  const section = catalogue.split(new RegExp(`^### ${number}\\. `, "m"))[1].split(/^##/m)[0];
  const rows = [...section.matchAll(/^\| `([^`]+)` \| ([^|]+) \|/gm)];
  if (rows.length > 0) return new Map(rows.map(([, code, label]) => [code, label.trim()]));
  const firstLine = section
    .split("\n")
    .slice(1)
    .find((line) => line.trim());
  return new Map(
    [...firstLine.split(". Command input", 1)[0].matchAll(/`([^`]+)` \(([^)]+)\)/g)].map(
      ([, code, label]) => [code, label],
    ),
  );
}

test("[#104] badge domains and labels match the approved Rule 0 catalogue and runtime enums", async (t) => {
  assert.deepEqual(Object.keys(statusBadges).sort(), Object.keys(scope).sort());
  assert.equal(Object.keys(scope).length, 26);

  for (const [domain, number] of Object.entries(scope)) {
    await t.test(domain, () => {
      const exportName =
        domain.replace(/[A-Z]/g, (letter) => `_${letter}`).toUpperCase() + "_VALUES";
      const values = contracts[exportName];
      assert.ok(Array.isArray(values), exportName);
      const labels = catalogueLabels(number);
      assert.deepEqual(Object.keys(statusBadges[domain]).sort(), [...values].sort());
      assert.deepEqual([...labels.keys()].sort(), [...values].sort());
      for (const value of values) {
        const [label, tone] = getStatusPresentation(domain, value);
        assert.equal(label, labels.get(value), `${domain}.${value}`);
        assert.match(tone, /^(neutral|info|success|warning|error)$/);
        assert.ok(render(h(StatusBadge, { domain, value })).endsWith(`${label}</span>`));
      }
    });
  }
});

test("[#104] all three badge variants preserve one semantic label and tone", () => {
  for (const variant of ["inline", "pill", "outlined"]) {
    const html = render(h(StatusBadge, { domain: "findingSeverity", value: "high", variant }));
    assert.match(html, new RegExp(`data-tone="error" data-variant="${variant}"`));
    assert.match(html, /High<\/span>$/);
  }
  assert.notEqual(
    getStatusPresentation("walletStatus", "active")[1],
    getStatusPresentation("registryStatus", "active")[1],
  );
  assert.equal(getStatusPresentation("runStatus", "finished")[1], "neutral");
  assert.equal(
    getStatusPresentation("deploymentStatus", "unknown")[0],
    "Unknown / Reconciliation Needed",
  );
});

test("[#104] distinguishes absent, composite and unsupported status presentations", () => {
  const badge = (domain, value, approvalSource) =>
    render(h(StatusBadge, { domain, value, approvalSource }));
  assert.match(badge("approvalStatus", null), /No approval entry/);
  assert.match(badge("registrySyncStatus", null), /Registry synchronization not applicable yet/);
  assert.match(badge("watcherState", null), /Not monitored/);
  assert.match(badge("approvalStatus", "approved", "system"), /Auto-approved — Local only/);
  assert.match(badge("approvalStatus", "approved", "human"), /Approved/);
  assert.match(badge("findingPresence", "acknowledged"), /Unknown status/);
  for (const value of ["constructor", "__proto__", "invented", ""]) {
    assert.deepEqual(getStatusPresentation("deploymentStatus", value), [
      "Unknown status",
      "neutral",
    ]);
  }
});
