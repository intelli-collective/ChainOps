// C-003 contract suite: M5 members directory (ADR-028 rule 5.3, TST-11).
// Runs against the stand-in and the real service (#134), the latter seeded with the shared
// fixtures (TST-06) in a transaction that is rolled back. The real-only tests below pin the
// C-033 pusher matching rules (ADR-026 r12.2, ADR-018 r3.5).
import type { m5, OrganizationId, ProjectId, UserId } from "@chainops/contracts";
import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  openRollbackTx,
  type RollbackFixture,
  seedTenancy,
} from "../../../../test/support/m5/permission-real.js";
import { realMembersDirectory } from "../../../../test/support/m5/call-context-real.js";
import { projectMembers } from "../infra/tables/project-members.table.js";
import { projects } from "../infra/tables/projects.table.js";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  developerCtx as ctx,
  MembersDirectoryStandIn,
} from "../../../../test/support/stand-ins/m5/index.js";

type MembersDirectory = m5.MembersDirectory;

const projectId = fx.project.chainVault.id;
const { owner, pm, developer } = fx.user;
const unknownUser = "019ae000-0000-7000-8000-0000000001ff" as UserId;
const unknownProject = "019ae000-0000-7000-8000-0000000003ff" as ProjectId;

const directoryContract = defineContractSuite<MembersDirectory>("MembersDirectory", (dir) => {
  it("[C-003] finds a project member by e-mail, case-insensitively", async () => {
    const email = `  ${developer.email.toUpperCase()} `;
    expect(await dir().findProjectMemberByEmail(ctx, projectId, email)).toBe(developer.id);
  });

  it("[C-003] returns null for a user who is not a project member", async () => {
    // The Org Owner is in the organization but not a ChainVault member.
    expect(await dir().findProjectMemberByEmail(ctx, projectId, owner.email)).toBeNull();
    expect(await dir().findProjectMemberByEmail(ctx, unknownProject, pm.email)).toBeNull();
  });

  it("[C-003] keeps only current project members", async () => {
    const kept = await dir().filterCurrentProjectMembers(ctx, projectId, [
      pm.id,
      owner.id,
      developer.id,
      unknownUser,
    ]);
    expect(kept).toEqual([pm.id, developer.id]);
  });

  it("[C-003] resolves display data in one batch and skips unknown users", async () => {
    const summaries = await dir().getUserSummaries(ctx, [developer.id, unknownUser]);
    expect(summaries.get(developer.id)).toEqual({
      userId: developer.id,
      displayName: developer.displayName,
      email: developer.email,
    });
    expect(summaries.has(unknownUser)).toBe(false);
  });
});

directoryContract("stand-in", () => new MembersDirectoryStandIn());

describe("real side", () => {
  let fixture: RollbackFixture | undefined;
  beforeAll(async () => {
    fixture = await openRollbackTx();
    await seedTenancy(fixture.tx);
  });
  afterAll(async () => {
    await fixture?.rollback();
  });
  directoryContract("real", () => realMembersDirectory(fixture?.tx));
});

// Real only: each test changes data, so each gets its own rolled-back transaction.
describe("real side: pusher matching and lifecycle", () => {
  const otherOrgCtx = {
    ...ctx,
    organizationId: "019ae000-0000-7000-8000-0000000002ff" as OrganizationId,
  };
  let fixture: RollbackFixture;
  beforeEach(async () => {
    fixture = await openRollbackTx();
    await seedTenancy(fixture.tx);
  });
  afterEach(async () => {
    await fixture.rollback();
  });

  it("[C-033] matches on the caller's transaction with the same rules as the stand-in", async () => {
    const email = `  ${developer.email.toUpperCase()}  `;
    const dir = realMembersDirectory(fixture.tx);
    for (const directory of [dir, new MembersDirectoryStandIn()]) {
      expect(await directory.findProjectMemberByEmailInTx(fixture.tx, ctx, projectId, email)).toBe(
        developer.id,
      );
      expect(
        await directory.findProjectMemberByEmailInTx(fixture.tx, ctx, projectId, owner.email),
      ).toBeNull();
    }
    expect(
      await dir.findProjectMemberByEmailInTx(fixture.tx, otherOrgCtx, projectId, email),
    ).toBeNull();
    await fixture.tx.delete(projectMembers).where(eq(projectMembers.userId, developer.id));
    expect(await dir.findProjectMemberByEmailInTx(fixture.tx, ctx, projectId, email)).toBeNull();
  });

  it("[AC-T-M5-011.2] an unmatched pusher gives no user, so the run author stays null", async () => {
    const dir = realMembersDirectory(fixture.tx);
    expect(await dir.findProjectMemberByEmail(ctx, projectId, "stranger@elsewhere.example")).toBe(
      null,
    );
    expect(await dir.findProjectMemberByEmail(ctx, projectId, "   ")).toBe(null);
  });

  it("[AC-T-M5-011.2] a former member no longer matches, but still resolves for history", async () => {
    await fixture.tx.delete(projectMembers).where(eq(projectMembers.userId, developer.id));
    const dir = realMembersDirectory(fixture.tx);
    expect(await dir.findProjectMemberByEmail(ctx, projectId, developer.email)).toBe(null);
    expect(await dir.filterCurrentProjectMembers(ctx, projectId, [developer.id])).toEqual([]);
    expect((await dir.getUserSummaries(ctx, [developer.id])).get(developer.id)).toMatchObject({
      displayName: developer.displayName,
    });
  });

  it("[C-033] matches only the project's own members, not other projects' or the Owner's", async () => {
    const dir = realMembersDirectory(fixture.tx);
    expect(await dir.findProjectMemberByEmail(ctx, projectId, owner.email)).toBe(null);
  });

  it("[C-033] a project of another organization gives no match and no members (tenant scope)", async () => {
    const dir = realMembersDirectory(fixture.tx);
    expect(await dir.findProjectMemberByEmail(otherOrgCtx, projectId, developer.email)).toBe(null);
    expect(await dir.filterCurrentProjectMembers(otherOrgCtx, projectId, [developer.id])).toEqual(
      [],
    );
  });

  it("[C-033] an archived project still matches; ingress decides what archive blocks", async () => {
    await fixture.tx
      .update(projects)
      .set({ archivedAt: new Date("2026-12-05T10:00:00.000Z") })
      .where(eq(projects.id, projectId));
    const dir = realMembersDirectory(fixture.tx);
    expect(await dir.findProjectMemberByEmail(ctx, projectId, developer.email)).toBe(developer.id);
  });

  it("[C-033] a deleted project has no members to match", async () => {
    await fixture.tx
      .update(projects)
      .set({
        archivedAt: new Date("2026-12-05T09:00:00.000Z"),
        deletedAt: new Date("2026-12-05T10:00:00.000Z"),
      })
      .where(eq(projects.id, projectId));
    const dir = realMembersDirectory(fixture.tx);
    expect(await dir.findProjectMemberByEmail(ctx, projectId, developer.email)).toBe(null);
    expect(await dir.filterCurrentProjectMembers(ctx, projectId, [pm.id])).toEqual([]);
  });

  // Pins two ASSUMPTIONs the owner has not approved yet (review R134-02, R134-04). If the owner
  // decides otherwise, change the service and flip these two tests.
  it("[C-003] ASSUMPTION: getUserSummaries resolves a user for a context of any organization", async () => {
    const dir = realMembersDirectory(fixture.tx);
    expect((await dir.getUserSummaries(otherOrgCtx, [developer.id])).has(developer.id)).toBe(true);
  });

  it("[C-003] ASSUMPTION: matching is scoped to the organization, not to ctx.projectId", async () => {
    const dir = realMembersDirectory(fixture.tx);
    const otherProjectCtx = {
      ...ctx,
      projectId: "019ae000-0000-7000-8000-0000000003fe" as ProjectId,
    };
    expect(await dir.findProjectMemberByEmail(otherProjectCtx, projectId, developer.email)).toBe(
      developer.id,
    );
  });

  it("[C-003] an empty list needs no read and the summary never carries secrets", async () => {
    const dir = realMembersDirectory(fixture.tx);
    expect(await dir.filterCurrentProjectMembers(ctx, projectId, [])).toEqual([]);
    expect((await dir.getUserSummaries(ctx, [])).size).toBe(0);
    const summary = (await dir.getUserSummaries(ctx, [pm.id])).get(pm.id);
    expect(Object.keys(summary ?? {}).sort()).toEqual(["displayName", "email", "userId"]);
  });
});

it("[C-003] stand-in: a removed member still resolves but is no longer a member", async () => {
  const dir = new MembersDirectoryStandIn();
  dir.removeMember(projectId, developer.id);
  expect(await dir.filterCurrentProjectMembers(ctx, projectId, [developer.id])).toEqual([]);
  expect((await dir.getUserSummaries(ctx, [developer.id])).has(developer.id)).toBe(true);
});
