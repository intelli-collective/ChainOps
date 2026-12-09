// Rule tests for the project-creation wizard (M5.4.F01). Run with plain `node --test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  EMPTY_DRAFT,
  createAttemptGuard,
  firstInvalidStep,
  parseCreatedProject,
  parseRepositories,
  repositoryBlock,
  rpcUrlProblem,
  toCreateProjectBody,
  validateInvitation,
  validateStep,
} from "./wizard.ts";

const draft = (over = {}) => ({
  ...EMPTY_DRAFT,
  name: "ChainVault",
  repositoryId: "0194f0c2-7a3b-7c1e-9d52-3f1a2b4c5d6e",
  ...over,
});
const repo = (over = {}) => ({
  repositoryId: "r1",
  fullName: "acme/chainvault",
  defaultBranch: "main",
  mainExists: true,
  alreadyLinkedProjectId: null,
  ...over,
});

test("[AC-M5.4.F01] the details step needs a name of 1-100 characters", () => {
  assert.deepEqual(validateStep("details", draft()), {});
  assert.ok(validateStep("details", draft({ name: "   " })).name);
  assert.ok(validateStep("details", draft({ name: "x".repeat(101) })).name);
  assert.ok(validateStep("details", draft({ description: "x".repeat(501) })).description);
});

test("[AC-M5.4.F01] the repository step needs a chosen repository", () => {
  assert.ok(validateStep("repository", draft({ repositoryId: "" })).repositoryId);
  assert.deepEqual(validateStep("repository", draft()), {});
});

test("[AC-M5.4.F01] a repository that is linked or has no main branch cannot be chosen", () => {
  assert.equal(repositoryBlock(repo()), undefined);
  assert.match(repositoryBlock(repo({ alreadyLinkedProjectId: "p1" })), /Already linked/);
  assert.match(repositoryBlock(repo({ mainExists: false })), /No main branch/);
});

test("[AC-M1.6.F01] the Sepolia RPC URL is optional and must be https", () => {
  assert.equal(rpcUrlProblem(""), undefined);
  assert.equal(rpcUrlProblem("  "), undefined);
  assert.equal(rpcUrlProblem("https://rpc.example.test/v1/<KEY>"), undefined);
  assert.ok(rpcUrlProblem("http://rpc.example.test"));
  assert.ok(rpcUrlProblem("not a url"));
  assert.ok(validateStep("pipeline", draft({ sepoliaRpcUrl: "ftp://x" })).sepoliaRpcUrl);
});

test("[AC-M5.4.F01] the create body has no RPC URL and no invitations", () => {
  const body = toCreateProjectBody(
    draft({
      description: "  Escrow  ",
      sepoliaRpcUrl: "https://rpc.example.test/v1/<KEY>",
      invitations: [{ email: "a@b.co", role: "developer" }],
    }),
  );
  assert.deepEqual(Object.keys(body).sort(), [
    "description",
    "name",
    "pipelineConfig",
    "repositoryId",
  ]);
  assert.equal(body.description, "Escrow");
  assert.doesNotMatch(JSON.stringify(body), /rpc|KEY|a@b\.co/);
  assert.deepEqual(body.pipelineConfig, {
    nodeVersion: "24",
    installCommand: "npm ci",
    compileCommand: "npx hardhat compile",
    testCommand: "npx hardhat test",
    settings: {},
  });
});

test("[AC-M5.4.F01] empty optional fields are left out of the body", () => {
  const body = toCreateProjectBody(
    draft({ description: " ", installCommand: "", compileCommand: " ", testCommand: "" }),
  );
  assert.equal("description" in body, false);
  assert.deepEqual(body.pipelineConfig, { nodeVersion: "24", settings: {} });
});

test("[AC-M5.4.F01] invitations need a valid, unique email", () => {
  const listed = [{ email: "a@b.co", role: "developer" }];
  assert.equal(validateInvitation("new@b.co", listed), undefined);
  assert.ok(validateInvitation("", listed));
  assert.ok(validateInvitation("nope", listed));
  assert.match(validateInvitation(" A@B.CO ", listed), /already listed/);
});

test("[AC-M5.4.F01] firstInvalidStep points at the earliest step with a problem", () => {
  assert.equal(firstInvalidStep(draft()), undefined);
  assert.equal(firstInvalidStep(draft({ name: "", repositoryId: "" })), "details");
  assert.equal(firstInvalidStep(draft({ repositoryId: "" })), "repository");
});

test("[AC-M5.4.F01] the repository list parser refuses an unreadable list", () => {
  assert.equal(parseRepositories({ repositories: [repo()] })[0].fullName, "acme/chainvault");
  assert.throws(() => parseRepositories({ repositories: [{ fullName: "a/b" }] }), /Unreadable/);
  assert.throws(() => parseRepositories(null), /Unreadable/);
});

test("[AC-M5.4.F01] the created-project parser reads the id and first run", () => {
  assert.deepEqual(parseCreatedProject({ projectId: "p1", firstRunId: "x", firstRunNumber: 1 }), {
    projectId: "p1",
    firstRunNumber: 1,
  });
  assert.throws(() => parseCreatedProject({}), /Unreadable/);
});

test("[AC-M5.4.F01] a double click sends one request with one Idempotency-Key", () => {
  let issued = 0;
  const guard = createAttemptGuard(() => `key-${++issued}`);
  assert.equal(guard.begin(), "key-1");
  assert.equal(guard.begin(), undefined);
  assert.equal(guard.begin(), undefined);
  assert.equal(issued, 1);
});

test("[AC-M5.4.F01] a retry of an unchanged draft reuses the key; an edit renews it", () => {
  let issued = 0;
  const guard = createAttemptGuard(() => `key-${++issued}`);
  assert.equal(guard.begin(), "key-1");
  guard.end();
  assert.equal(guard.begin(), "key-1");
  guard.end();
  guard.renew();
  assert.equal(guard.begin(), "key-2");
});
