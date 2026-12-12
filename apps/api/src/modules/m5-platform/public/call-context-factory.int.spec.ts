// C-003 contract suite: M5 CallContextFactory (ADR-002 rule 8, BE-20, TST-11).
// `fromRequest` needs a real session, so the shared suite pins `forSystem` only; the real side
// (#134) adds its own `fromRequest` tests, seeded with the shared fixtures (TST-06) in a
// transaction that is rolled back.
import type { CorrelationId, m5 } from "@chainops/contracts";
import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  authenticatedRequest,
  REAL_CORRELATION_ID,
  realCallContextFactory,
} from "../../../../test/support/m5/call-context-real.js";
import {
  openRollbackTx,
  type RollbackFixture,
  seedTenancy,
} from "../../../../test/support/m5/permission-real.js";
import { NotAuthenticatedError } from "../http/session.guard.js";
import { projects } from "../infra/tables/projects.table.js";
import { organizations } from "../infra/tables/organizations.table.js";
import { organizationMembers } from "../infra/tables/organization-members.table.js";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  CallContextFactoryStandIn,
  developerCtx,
} from "../../../../test/support/stand-ins/m5/index.js";

type CallContextFactory = m5.CallContextFactory;

const correlationId = "019ae000-0000-7000-8000-000000000c04" as CorrelationId;
const organizationId = fx.org.chainOpsTeam.id;
const projectId = fx.project.chainVault.id;

const factoryContract = defineContractSuite<CallContextFactory>("CallContextFactory", (f) => {
  it("[C-003] forSystem builds a system actor with the given scope and correlation ID", () => {
    expect(f().forSystem("m3.watcher", { organizationId, projectId }, correlationId)).toEqual({
      actor: { kind: "system", component: "m3.watcher" },
      organizationId,
      projectId,
      correlationId,
    });
  });

  it("[C-003] forSystem keeps onBehalfOfUserId and omits a missing projectId", () => {
    const ctx = f().forSystem("m5.org-delete", { organizationId }, correlationId, fx.user.owner.id);
    expect(ctx).toEqual({
      actor: { kind: "system", component: "m5.org-delete", onBehalfOfUserId: fx.user.owner.id },
      organizationId,
      correlationId,
    });
    expect(ctx).not.toHaveProperty("projectId");
  });
});

factoryContract("stand-in", () => new CallContextFactoryStandIn());

describe("real side", () => {
  let fixture: RollbackFixture | undefined;
  beforeAll(async () => {
    fixture = await openRollbackTx();
    await seedTenancy(fixture.tx);
  });
  afterAll(async () => {
    await fixture?.rollback();
  });
  factoryContract("real", () => realCallContextFactory(fixture?.tx));
});

// Real only: `fromRequest` builds ctx from the verified session and the route path (BE-20).
describe("real side: fromRequest", () => {
  const { developer, member, owner } = fx.user;
  const slug = "chainops-team";
  let fixture: RollbackFixture;
  let factory: m5.CallContextFactory;
  beforeEach(async () => {
    fixture = await openRollbackTx();
    await seedTenancy(fixture.tx);
    factory = realCallContextFactory(fixture.tx);
  });
  afterEach(async () => {
    await fixture.rollback();
  });

  it("[C-003] builds a user ctx from the session, the org slug and the project ID", async () => {
    const request = await authenticatedRequest(developer.id, { slug, projectId });
    expect(await factory.fromRequest(request)).toEqual({
      actor: { kind: "user", userId: developer.id },
      organizationId,
      projectId,
      correlationId: REAL_CORRELATION_ID,
    });
  });

  it("[C-003] builds an organization-level ctx when the route has no project", async () => {
    const ctx = await factory.fromRequest(await authenticatedRequest(member.id, { slug }));
    expect(ctx).toEqual({
      actor: { kind: "user", userId: member.id },
      organizationId,
      correlationId: REAL_CORRELATION_ID,
    });
    expect(ctx).not.toHaveProperty("projectId");
  });

  it("[S-01] resolves a project-only route from its organization and verified session", async () => {
    for (const user of [developer, owner]) {
      expect(await factory.fromRequest(await authenticatedRequest(user.id, { projectId }))).toEqual(
        {
          actor: { kind: "user", userId: user.id },
          organizationId,
          projectId,
          correlationId: REAL_CORRELATION_ID,
        },
      );
    }
  });

  it("[S-01] a project in another organization is hidden, even with a forged tenant hint", async () => {
    await fixture.tx
      .delete(organizationMembers)
      .where(eq(organizationMembers.userId, developer.id));
    const request = {
      ...(await authenticatedRequest(developer.id, { projectId })),
      body: { organizationId },
      query: { slug },
      headers: { "x-organization-id": organizationId },
    };
    await expect(factory.fromRequest(request)).rejects.toMatchObject({
      code: "PLATFORM_NOT_FOUND",
    });
  });

  it("[S-01] a project-only route cannot resolve a deleted organization", async () => {
    await fixture.tx
      .update(organizations)
      .set({ deletedAt: new Date("2026-12-05T10:00:00.000Z") })
      .where(eq(organizations.id, organizationId));
    await expect(
      factory.fromRequest(await authenticatedRequest(developer.id, { projectId })),
    ).rejects.toMatchObject({ code: "PLATFORM_NOT_FOUND" });
  });

  it("[S-01] an explicit organization slug must still match the project", async () => {
    await expect(
      factory.fromRequest(
        await authenticatedRequest(developer.id, { slug: "another-org", projectId }),
      ),
    ).rejects.toMatchObject({ code: "PLATFORM_NOT_FOUND" });
  });

  it("[C-003] carries no role, and an Org Owner without a project role still resolves", async () => {
    const ctx = await factory.fromRequest(
      await authenticatedRequest(owner.id, { slug, projectId }),
    );
    expect(ctx.actor).toEqual({ kind: "user", userId: owner.id });
    expect(JSON.stringify(ctx)).not.toMatch(/role/i);
  });

  it("[C-003] never takes the actor or tenant from the request body, query or headers", async () => {
    const request = {
      ...(await authenticatedRequest(developer.id, { slug, projectId })),
      body: { organizationId: "<OTHER>", actor: { kind: "user", userId: owner.id } },
      query: { organizationId: "<OTHER>" },
      headers: { "x-organization-id": "<OTHER>" },
    };
    expect((await factory.fromRequest(request)).actor).toEqual({
      kind: "user",
      userId: developer.id,
    });
  });

  it("[C-003] a request without a verified session is 401, even with path parameters", async () => {
    await expect(factory.fromRequest({ headers: {}, params: { slug } })).rejects.toBeInstanceOf(
      NotAuthenticatedError,
    );
  });

  it("[API-06] someone outside the organization gets the same 404 as an unknown slug", async () => {
    const stranger = "019ae000-0000-7000-8000-0000000001fe" as typeof owner.id;
    for (const params of [{ slug }, { slug: "no-such-org" }]) {
      await expect(
        factory.fromRequest(await authenticatedRequest(stranger, params)),
      ).rejects.toMatchObject({ code: "PLATFORM_NOT_FOUND" });
    }
  });

  it("[API-06] an unknown, malformed or deleted project is a 404, never a database error", async () => {
    await fixture.tx
      .update(projects)
      .set({
        archivedAt: new Date("2026-12-05T09:00:00.000Z"),
        deletedAt: new Date("2026-12-05T10:00:00.000Z"),
      })
      .where(eq(projects.id, projectId));
    for (const id of [
      projectId,
      "019ae000-0000-7000-8000-0000000003ff",
      "not-a-uuid",
      "' OR 1=1 --",
    ]) {
      const routes: Record<string, string>[] = [{ slug, projectId: id }, { projectId: id }];
      for (const params of routes) {
        await expect(
          factory.fromRequest(await authenticatedRequest(developer.id, params)),
        ).rejects.toMatchObject({ code: "PLATFORM_NOT_FOUND" });
      }
    }
  });

  it("[C-003] an archived project still resolves (what archive blocks is can()'s job)", async () => {
    await fixture.tx
      .update(projects)
      .set({ archivedAt: new Date("2026-12-05T10:00:00.000Z") })
      .where(eq(projects.id, projectId));
    const routes: Record<string, string>[] = [{ slug, projectId }, { projectId }];
    for (const params of routes) {
      const ctx = await factory.fromRequest(await authenticatedRequest(developer.id, params));
      expect(ctx.projectId).toBe(projectId);
    }
  });

  it("[C-003] a route with no organization parameter is a programming error, not a 404", async () => {
    await expect(factory.fromRequest(await authenticatedRequest(developer.id, {}))).rejects.toThrow(
      /no organization parameter/,
    );
  });
});

it("[C-003] stand-in fromRequest returns the configured context", async () => {
  const f = new CallContextFactoryStandIn();
  expect(await f.fromRequest({})).toEqual(developerCtx);
  const pmCtx = { ...developerCtx, actor: { kind: "user", userId: fx.user.pm.id } } as const;
  f.setRequestContext(pmCtx);
  expect(await f.fromRequest({})).toEqual(pmCtx);
});
