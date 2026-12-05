// C-003 contract suite: M5 members directory (ADR-028 rule 5.3, TST-11).
// Runs against the stand-in now; the real-service ticket adds the real side, seeded with the
// shared fixtures (TST-06).
import type { m5, ProjectId, UserId } from "@chainops/contracts";
import { expect, it } from "vitest";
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

it("[C-003] stand-in: a removed member still resolves but is no longer a member", async () => {
  const dir = new MembersDirectoryStandIn();
  dir.removeMember(projectId, developer.id);
  expect(await dir.filterCurrentProjectMembers(ctx, projectId, [developer.id])).toEqual([]);
  expect((await dir.getUserSummaries(ctx, [developer.id])).has(developer.id)).toBe(true);
});
