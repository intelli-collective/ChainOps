// Rule tests for the project-creation wizard (M5.4.F01). Run with plain `node --test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  EMPTY_DRAFT,
  createAttemptGuard,
  createWithEnvironment,
  placeM1Refusal,
  placeServerErrors,
  startSubmit,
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
    settings: { rootDirectory: "./" },
  });
});

test("[AC-M5.4.F01] empty optional fields are left out of the body", () => {
  const body = toCreateProjectBody(
    draft({
      description: " ",
      rootDirectory: " ",
      installCommand: "",
      compileCommand: " ",
      testCommand: "",
    }),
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

test("[AC-M5.4.F01] startSubmit sends once for a double click and reuses the key on retry", () => {
  let issued = 0;
  const guard = createAttemptGuard(() => `key-${++issued}`);
  const sent = [];
  let settle;
  const send = (key, settled) => {
    sent.push(key);
    settle = settled;
  };
  assert.equal(startSubmit(guard, send), true);
  assert.equal(startSubmit(guard, send), false);
  assert.deepEqual(sent, ["key-1"]);
  settle();
  assert.equal(startSubmit(guard, send), true);
  assert.deepEqual(sent, ["key-1", "key-1"]);
  settle();
  guard.renew();
  assert.equal(startSubmit(guard, send), true);
  assert.deepEqual(sent, ["key-1", "key-1", "key-2"]);
});

function fakeCalls({ environmentFails = false, projectFails = false } = {}) {
  const sent = { projects: [], environments: [] };
  return {
    sent,
    calls: {
      createProject: async (body, key) => {
        sent.projects.push({ body, key });
        if (projectFails) throw new Error("create refused");
        return { projectId: "p1", name: body.name, firstRunId: null };
      },
      createEnvironment: async (projectId, rpcUrl) => {
        sent.environments.push({ projectId, rpcUrl });
        if (environmentFails) throw new Error("environment refused");
      },
    },
  };
}

test("[AC-M5.4.F01] two submit clicks while the create call is open send one POST with one key", async () => {
  let issued = 0;
  const guard = createAttemptGuard(() => `key-${++issued}`);
  const { calls, sent } = fakeCalls();
  const pending = [];
  const click = () =>
    startSubmit(guard, (key, settled) => {
      pending.push(createWithEnvironment(calls, draft(), key).finally(settled));
    });
  assert.equal(click(), true);
  assert.equal(click(), false);
  await Promise.all(pending);
  assert.equal(sent.projects.length, 1);
  assert.equal(sent.projects[0].key, "key-1");
});

test("[AC-M5.4.F01] a draft without an RPC URL creates the project only", async () => {
  const { calls, sent } = fakeCalls();
  const outcome = await createWithEnvironment(calls, draft(), "k");
  assert.equal(outcome.environment, "none");
  assert.equal(sent.environments.length, 0);
});

test("[AC-M1.6.F01] the RPC URL goes to the environment call after the project, never in the create body", async () => {
  const { calls, sent } = fakeCalls();
  const url = "https://rpc.example.test/<RPC_KEY>";
  const outcome = await createWithEnvironment(calls, draft({ sepoliaRpcUrl: ` ${url} ` }), "k");
  assert.equal(outcome.environment, "created");
  assert.deepEqual(sent.environments, [{ projectId: "p1", rpcUrl: url }]);
  assert.equal(JSON.stringify(sent.projects[0].body).includes("rpc.example.test"), false);
});

test("[AC-M1.6.F01] a failed environment call keeps the project and reports the failure", async () => {
  const { calls } = fakeCalls({ environmentFails: true });
  const outcome = await createWithEnvironment(
    calls,
    draft({ sepoliaRpcUrl: "https://rpc.example.test/<RPC_KEY>" }),
    "k",
  );
  assert.equal(outcome.environment, "failed");
  assert.equal(outcome.project.projectId, "p1");
  assert.match(outcome.environmentError.message, /environment refused/);
});

test("[AC-M5.4.F01] a failed project call throws and sends no environment call", async () => {
  const { calls, sent } = fakeCalls({ projectFails: true });
  await assert.rejects(
    createWithEnvironment(
      calls,
      draft({ sepoliaRpcUrl: "https://rpc.example.test/<RPC_KEY>" }),
      "k",
    ),
    /create refused/,
  );
  assert.equal(sent.environments.length, 0);
});

test("[AC-M5.4.F01] server field errors go to the earliest step that owns the field", () => {
  const fields = new Map([
    ["pipelineConfig.installCommand", ["Too long."]],
    ["repositoryId", ["Not a repository."]],
    ["unknown.path", ["Ignored."]],
  ]);
  assert.deepEqual(placeServerErrors(fields), {
    step: "repository",
    errors: { repositoryId: "Not a repository." },
  });
  assert.deepEqual(
    placeServerErrors(new Map([["pipelineConfig.nodeVersion", ["Bad.", "Worse."]]])),
    {
      step: "pipeline",
      errors: { nodeVersion: "Bad. Worse." },
    },
  );
  assert.equal(placeServerErrors(new Map([["unknown.path", ["x"]]])), undefined);
  assert.equal(placeServerErrors(new Map()), undefined);
});

test("[#156] M1 refusals go to the step that can fix them", () => {
  for (const code of [
    "M1_REPOSITORY_ALREADY_LINKED",
    "M1_REPOSITORY_NOT_GRANTED",
    "M1_RELEASE_BRANCH_MISSING",
  ]) {
    const placed = placeM1Refusal({ code });
    assert.equal(placed.step, "repository");
    assert.ok(placed.errors.repositoryId);
  }
  assert.deepEqual(
    placeM1Refusal({
      code: "M1_PIPELINE_CONFIG_INVALID",
      denialReasons: [
        { code: "rootDirectory", message: "Root directory: no." },
        { code: "settings", message: "Not a field." },
      ],
    }),
    { step: "pipeline", errors: { rootDirectory: "Root directory: no." } },
  );
  assert.equal(
    placeM1Refusal({ code: "M1_RELEASE_BRANCH_MISSING" })?.errors.repositoryId,
    "This repository has no main branch yet. Add a first commit on main and try again.",
  );
  assert.equal(placeM1Refusal({ code: "M1_RUNS_DISABLED" }), undefined);
  assert.equal(placeM1Refusal({ code: "toString" }), undefined);
  assert.equal(placeM1Refusal(undefined), undefined);
});

test("[#156] commands and the root directory keep M1's limits", () => {
  assert.deepEqual(validateStep("pipeline", draft({ testCommand: "x".repeat(500) })), {});
  assert.ok(validateStep("pipeline", draft({ testCommand: "x".repeat(501) })).testCommand);
  assert.ok(validateStep("pipeline", draft({ rootDirectory: "x".repeat(201) })).rootDirectory);
});
