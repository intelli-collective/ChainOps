// createProject (C-031, ADR-024 rule 6): step order, creator as PM, refusals before the transaction,
// and that a failing step leaves the transaction rolled back. Real PostgreSQL rollback is in
// http/projects.int.spec.ts.
import type {
  CallContext,
  CorrelationId,
  m5,
  ProjectId,
  RequestKey,
  Result,
  Tx,
  UserId,
} from "@chainops/contracts";
import { describe, expect, it, vi } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  defaultDraft,
  m1Ids,
  ProjectSetupServiceStandIn,
} from "../../../../test/support/stand-ins/m1/index.js";
import { PolicyServiceStandIn } from "../../../../test/support/stand-ins/m4/index.js";
import type { CallContextFactory } from "../../../platform/context/call-context.factory.js";
import type { DatabaseService } from "../../../platform/db/database.service.js";
import type { MembershipRepository } from "../infra/membership.repository.js";
import type { OrganizationsRepository } from "../infra/organizations.repository.js";
import type { ProjectsRepository } from "../infra/projects.repository.js";
import { CreateProjectService } from "./create-project.service.js";

const org = fx.org.chainOpsTeam;
const owner = fx.user.owner.id;
const newProjectId = "019ae000-0000-7000-8000-0000000a0001" as ProjectId;
const tx = {} as Tx;
const ctx: CallContext = {
  actor: { kind: "user", userId: owner },
  organizationId: org.id,
  correlationId: "019ae000-0000-7000-8000-000000000c14" as CorrelationId,
};
const input: m5.CreateProjectInput = {
  organizationId: org.id,
  name: "  ChainVault  ",
  description: "Escrow contracts",
  repositoryId: m1Ids.repository,
  pipelineConfig: defaultDraft,
  invitations: [],
  requestKey: "019ae000-0000-7000-8000-000000000b01" as RequestKey,
};

interface Options {
  readonly nameTaken?: boolean;
  readonly setup?: ProjectSetupServiceStandIn;
  readonly policies?: PolicyServiceStandIn;
  readonly audit?: m5.AuditService["recordInTx"];
}

function service(options: Options = {}) {
  const order: string[] = [];
  let rolledBack = false;
  const database = {
    // Like Drizzle: a throw inside the callback rolls back and is rethrown.
    withTransaction: async <T>(operation: (t: Tx) => Promise<T>): Promise<T> => {
      try {
        return await operation(tx);
      } catch (error) {
        rolledBack = true;
        throw error;
      }
    },
  } as unknown as DatabaseService;
  const insertWithCreatorPmInTx = vi.fn(() => {
    order.push("project+pm");
    return Promise.resolve(options.nameTaken ? "name_taken" : newProjectId);
  });
  const projects = { insertWithCreatorPmInTx } as unknown as ProjectsRepository;
  const organizations = {
    findBySlugForUserInTx: vi.fn((_t: Tx, slug: string) =>
      Promise.resolve(slug === "chainops-team" ? { id: org.id, role: "owner" } : undefined),
    ),
  } as unknown as OrganizationsRepository;
  const contexts = {
    create: (parts: Omit<CallContext, "correlationId">) => ({
      ...parts,
      correlationId: ctx.correlationId,
    }),
  } as unknown as CallContextFactory;
  const assertCan = vi.fn(() => Promise.resolve({}));
  const permissions = { assertCan } as unknown as m5.PermissionService;
  const recordInTx = vi.fn(
    options.audit ??
      (() => {
        order.push("audit");
        return Promise.resolve("audit-1");
      }),
  );
  const audit = { recordInTx } as unknown as m5.AuditService;
  const setup = options.setup ?? new ProjectSetupServiceStandIn();
  const policies = options.policies ?? new PolicyServiceStandIn();
  const createDefaultInTx = policies.createDefaultInTx.bind(policies);
  const createDefault = vi
    .spyOn(policies, "createDefaultInTx")
    .mockImplementation((t, c, projectId) => {
      order.push("policy");
      return createDefaultInTx(t, c, projectId);
    });
  const lockOrgMemberInTx = vi.fn(() => Promise.resolve("owner"));
  const memberships = { lockOrgMemberInTx } as unknown as MembershipRepository;
  const subject = new CreateProjectService(
    database,
    organizations,
    projects,
    contexts,
    permissions,
    audit,
    setup,
    policies,
    memberships,
  );
  return {
    lockOrgMemberInTx,
    subject,
    setup,
    policies,
    createDefault,
    order,
    assertCan,
    recordInTx,
    insertWithCreatorPmInTx,
    rolledBack: () => rolledBack,
  };
}

const okValue = <T>(result: Result<T>): T => {
  if (!result.ok) throw new Error(`expected ok, got ${result.error.code}`);
  return result.value;
};

describe("CreateProjectService.createProject", () => {
  it("[T-M5-014-AC2] creates the project with the creator as PM, then M1 steps, policy v1, first run and audit, in order", async () => {
    const s = service();
    const value = okValue(await s.subject.createProject(ctx, input));
    expect(value).toEqual({
      projectId: newProjectId,
      firstRunId: m1Ids.firstRun,
      firstRunNumber: 1,
      invitationIds: [],
    });
    expect(s.insertWithCreatorPmInTx).toHaveBeenCalledWith(tx, {
      organizationId: org.id,
      name: "ChainVault",
      description: "Escrow contracts",
      framework: "hardhat",
      creatorUserId: owner,
    });
    expect(s.setup.calls.map((c) => c.method)).toEqual([
      "linkRepositoryInTx",
      "createInitialConfigInTx",
      "createFirstRunInTx",
    ]);
    expect(s.order).toEqual(["project+pm", "policy", "audit"]);
    expect(s.policies.currentOf(newProjectId)?.policyVersion).toBe(1);
    expect(s.recordInTx).toHaveBeenCalledWith(
      tx,
      { ...ctx, projectId: newProjectId },
      {
        action: "m5.project.created",
        resource: { type: "project", id: newProjectId },
        organizationId: org.id,
        projectId: newProjectId,
        details: {
          name: "ChainVault",
          repositoryId: m1Ids.repository,
          repositoryFullName: "chainops-team/chainvault",
          firstRunId: m1Ids.firstRun,
        },
        detailsSchemaVersion: 1,
      },
    );
  });

  it("[AC-M5.5.F03-24] a creator removed while GitHub was read gets no project", async () => {
    const s = service();
    s.assertCan.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error("NOT_A_MEMBER"));
    await expect(s.subject.createProject(ctx, input)).rejects.toThrow("NOT_A_MEMBER");
    expect(s.lockOrgMemberInTx).toHaveBeenCalledWith(tx, org.id, owner, "share");
    expect(s.insertWithCreatorPmInTx).not.toHaveBeenCalled();
    expect(s.rolledBack()).toBe(true);
  });

  it("[T-M5-014] checks project.create on the organization before anything else", async () => {
    const s = service();
    s.assertCan.mockRejectedValueOnce(new Error("ROLE_INSUFFICIENT"));
    await expect(s.subject.createProject(ctx, input)).rejects.toThrow("ROLE_INSUFFICIENT");
    expect(s.assertCan).toHaveBeenCalledWith(ctx, "project.create", {
      type: "organization",
      id: org.id,
      organizationId: org.id,
    });
    expect(s.insertWithCreatorPmInTx).not.toHaveBeenCalled();
  });

  it("[T-M5-014] refuses a system actor, another organization and invitations without writing", async () => {
    const s = service();
    const system: CallContext = {
      ...ctx,
      actor: { kind: "system", component: "m5.test" } as never,
    };
    const asSystem = await s.subject.createProject(system, input);
    expect(asSystem.ok || asSystem.error.code).toBe("M5_FORBIDDEN");
    const otherOrg = await s.subject.createProject(ctx, {
      ...input,
      organizationId: "019ae000-0000-7000-8000-0000000b0999" as never,
    });
    expect(otherOrg.ok || otherOrg.error.code).toBe("PLATFORM_NOT_FOUND");
    const invited = await s.subject.createProject(ctx, {
      ...input,
      invitations: [{ email: "dev@chainops.example", role: "developer" }],
    });
    expect(invited.ok || invited.error.code).toBe("PLATFORM_VALIDATION_FAILED");
    expect(s.assertCan).not.toHaveBeenCalled();
    expect(s.insertWithCreatorPmInTx).not.toHaveBeenCalled();
  });

  it.each([
    [
      "a repository not granted",
      { repositoryId: "019ae000-0000-7000-8000-000000079999" },
      "M1_REPOSITORY_NOT_GRANTED",
    ],
    [
      "a repository without main",
      { repositoryId: m1Ids.repositoryWithoutMain },
      "M1_RELEASE_BRANCH_MISSING",
    ],
    [
      "invalid pipeline settings",
      { pipelineConfig: { ...defaultDraft, nodeVersion: "18" } },
      "M1_PIPELINE_CONFIG_INVALID",
    ],
  ])("[T-M5-014] refuses %s before the transaction", async (_label, change, code) => {
    const s = service();
    const result = await s.subject.createProject(ctx, { ...input, ...(change as object) });
    expect(result.ok || result.error.code).toBe(code);
    expect(s.insertWithCreatorPmInTx).not.toHaveBeenCalled();
  });

  it("[T-M5-014] passes M1's field reasons through for invalid pipeline settings", async () => {
    const s = service();
    const result = await s.subject.createProject(ctx, {
      ...input,
      pipelineConfig: { ...defaultDraft, nodeVersion: "18" as never },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.reasons?.[0]?.code).toBe("nodeVersion");
  });

  it("[T-M5-014] refuses GitHub not connected (no granted repositories for the organization)", async () => {
    const s = service({ setup: new ProjectSetupServiceStandIn({ repositories: new Map() }) });
    const result = await s.subject.createProject(ctx, input);
    expect(result.ok || result.error.code).toBe("M1_GITHUB_NOT_CONNECTED");
  });

  it("[T-M5-014] answers M5_PROJECT_NAME_TAKEN and rolls back when the name is used", async () => {
    const s = service({ nameTaken: true });
    const result = await s.subject.createProject(ctx, input);
    expect(result.ok || result.error).toMatchObject({
      category: "conflict",
      code: "M5_PROJECT_NAME_TAKEN",
    });
    expect(s.rolledBack()).toBe(true);
    expect(s.setup.calls).toEqual([]);
  });

  it("[T-M5-014-AC1] a step returning a failure rolls the transaction back and returns it", async () => {
    const setup = new ProjectSetupServiceStandIn();
    vi.spyOn(setup, "createFirstRunInTx").mockResolvedValue({
      ok: false,
      error: { category: "ineligible", code: "M1_RUNS_DISABLED", message: "Runs are disabled." },
    });
    const s = service({ setup });
    const result = await s.subject.createProject(ctx, input);
    expect(result.ok || result.error.code).toBe("M1_RUNS_DISABLED");
    expect(s.rolledBack()).toBe(true);
    expect(s.recordInTx).not.toHaveBeenCalled();
  });

  it("[T-M5-014-AC1] a step that throws (C-015) rolls back and the error propagates", async () => {
    const policies = new PolicyServiceStandIn();
    const s = service({ policies });
    s.createDefault.mockRejectedValueOnce(new Error("policy store down"));
    await expect(s.subject.createProject(ctx, input)).rejects.toThrow("policy store down");
    expect(s.rolledBack()).toBe(true);
    expect(s.setup.calls.map((c) => c.method)).not.toContain("createFirstRunInTx");
  });
});

describe("CreateProjectService.createInOrganization", () => {
  const fields = {
    name: input.name,
    description: input.description,
    repositoryId: input.repositoryId,
    pipelineConfig: input.pipelineConfig,
  };

  it("[T-M5-014-AC3] builds ctx from the session user and passes the Idempotency-Key as requestKey", async () => {
    const s = service();
    const spy = vi.spyOn(s.subject, "createProject");
    okValue(await s.subject.createInOrganization(owner, "ChainOps-Team", fields, input.requestKey));
    expect(spy).toHaveBeenCalledWith(
      {
        actor: { kind: "user", userId: owner },
        organizationId: org.id,
        correlationId: ctx.correlationId,
      },
      { ...fields, organizationId: org.id, invitations: [], requestKey: input.requestKey },
    );
  });

  it("[T-M5-014] answers PLATFORM_NOT_FOUND for an organization the caller is not in", async () => {
    const s = service();
    const result = await s.subject.createInOrganization(
      "019ae000-0000-7000-8000-000000000999" as UserId,
      "someone-else",
      fields,
      input.requestKey,
    );
    expect(result.ok || result.error.code).toBe("PLATFORM_NOT_FOUND");
    expect(s.assertCan).not.toHaveBeenCalled();
  });
});
