// Unit tests for the GitHub connection rules (M1.1.F01).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildManifest,
  manifestAction,
  parseConnection,
  parseGitHubUrl,
  parsePendingInstall,
  readSetupIntent,
  validGitHubOrg,
  webhookUrl,
} from "./github.ts";

const pending = { state: "s1", orgId: "o1", orgSlug: "acme" };
const back = { code: "c1", state: "s1", installationId: "7", setupAction: "install" };

test("[AC-M1.1.F01] /setup without GitHub values shows the setup form", () => {
  assert.deepEqual(readSetupIntent({}, null, null), { kind: "setup" });
});

test("[AC-M1.1.F01] a returned install uses the organization that started it", () => {
  assert.deepEqual(readSetupIntent(back, pending, null), {
    kind: "finish-install",
    code: "c1",
    state: "s1",
    installationId: "7",
    orgId: "o1",
    orgSlug: "acme",
  });
});

test("[AC-M1.1.F01] an install with another state, or none started here, is never sent", () => {
  for (const [query, stored] of [
    [{ ...back, state: "forged" }, pending],
    [back, null],
    [{ ...back, code: undefined }, pending],
    [{ code: "c1", state: "other" }, pending],
    [{ code: "c1", state: "other" }, null],
  ]) {
    const intent = readSetupIntent(query, stored, "setup-state");
    assert.equal(intent.kind, "install-stopped");
    assert.equal(intent.reason, "unmatched");
  }
});

test("[AC-M1.1.F01] an install that a GitHub owner must approve says so", () => {
  const intent = readSetupIntent({ setupAction: "request" }, pending, null);
  assert.deepEqual(intent, { kind: "install-stopped", reason: "requested", orgSlug: "acme" });
});

test("[AC-M1.1.F01] a return without an installation uses the chosen account, if there is one", () => {
  const query = { code: "c1", state: "s1" };
  const plain = readSetupIntent(query, pending, null);
  assert.equal(plain.kind, "finish-install");
  assert.equal("installationId" in plain, false);
  const chosen = readSetupIntent(query, { ...pending, installationId: "9" }, null);
  assert.equal(chosen.installationId, "9");
});

test("[AC-M1.1.F01] cancelling on GitHub says so", () => {
  const intent = readSetupIntent({ error: "access_denied", state: "s1" }, pending, null);
  assert.deepEqual(intent, { kind: "install-stopped", reason: "cancelled", orgSlug: "acme" });
  const withoutPending = readSetupIntent({ error: "access_denied" }, null, null);
  assert.deepEqual(withoutPending, { kind: "install-stopped", reason: "cancelled", orgSlug: null });
});

test("[AC-M1.1.F01] code and state without an installation finish the App setup", () => {
  assert.deepEqual(readSetupIntent({ code: "c2", state: "s2" }, pending, "s2"), {
    kind: "finish-app",
    code: "c2",
    state: "s2",
  });
});

test("[AC-M1.1.F01] unreadable browser storage counts as nothing stored", () => {
  assert.equal(parsePendingInstall(null), null);
  assert.equal(parsePendingInstall("{"), null);
  assert.equal(parsePendingInstall('{"state":"s1"}'), null);
  assert.deepEqual(parsePendingInstall(JSON.stringify(pending)), pending);
});

test("[AC-M1.1.F01] links that do not lead to GitHub are refused", () => {
  assert.throws(() => parseGitHubUrl({ githubUrl: "https://github.com.evil.test/x" }));
  assert.throws(() => parseGitHubUrl({ githubUrl: "javascript:alert(1)" }));
  const connection = {
    status: "connected",
    accountLogin: "acme",
    liveAccess: "granted",
    grantedRepositoryCount: 1,
    manageUrl: "javascript:alert(1)",
    canManage: true,
  };
  assert.throws(() => parseConnection(connection));
  assert.equal(parseConnection({ ...connection, manageUrl: null }).accountLogin, "acme");
});

test("[AC-M1.1.F01] a local install needs the webhook tunnel; a hosted one uses its own URL", () => {
  assert.equal(webhookUrl("http://localhost:3000", null), null);
  assert.equal(webhookUrl("http://localhost:3000", "https://smee.io/x"), "https://smee.io/x");
  assert.equal(
    webhookUrl("https://chainops.test", null),
    "https://chainops.test/api/v1/github/webhook",
  );
});

test("[AC-M1.1.F01] the App asks only for read access to contents and metadata", () => {
  const manifest = buildManifest("https://chainops.test", "https://chainops.test/hook", "ab12");
  assert.deepEqual(manifest.default_permissions, { contents: "read", metadata: "read" });
  assert.deepEqual(manifest.default_events, ["push"]);
  assert.equal(manifest.request_oauth_on_install, true);
  assert.deepEqual(manifest.callback_urls, ["https://chainops.test/setup"]);
});

test("[AC-M1.1.F01] the App is created on the chosen GitHub account", () => {
  assert.equal(manifestAction("", "a b"), "https://github.com/settings/apps/new?state=a%20b");
  assert.equal(
    manifestAction("acme", "s"),
    "https://github.com/organizations/acme/settings/apps/new?state=s",
  );
  assert.equal(validGitHubOrg("intelli-collective"), true);
  for (const bad of ["", "-a", "a--b", "a/b", "a".repeat(40)])
    assert.equal(validGitHubOrg(bad), false);
});
