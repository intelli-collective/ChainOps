// C-003 failure behaviour: a database failure is "unavailable", never an empty answer or null
// (a lost pusher match must not look like "no member"). Unit test: the database is a stub.
import type {
  CallContext,
  CorrelationId,
  OrganizationId,
  ProjectId,
  UserId,
} from "@chainops/contracts";
import { describe, expect, it } from "vitest";
import type { DatabaseService } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import type { MembersRepository } from "../infra/members.repository.js";
import { MembersDirectoryService } from "./members-directory.service.js";

const ctx: CallContext = {
  actor: { kind: "user", userId: "019ae000-0000-7000-8000-000000000105" as UserId },
  organizationId: "019ae000-0000-7000-8000-000000000201" as OrganizationId,
  correlationId: "019ae000-0000-7000-8000-000000000c12" as CorrelationId,
};
const projectId = "019ae000-0000-7000-8000-000000000301" as ProjectId;
const userId = "019ae000-0000-7000-8000-000000000104" as UserId;

const failing = new MembersDirectoryService(
  {
    db: { transaction: () => Promise.reject(new Error("connection refused")) },
  } as unknown as DatabaseService,
  {} as MembersRepository,
);

describe("MembersDirectoryService when the database fails", () => {
  it("[C-003] findProjectMemberByEmail throws UnavailableError, not null", async () => {
    await expect(
      failing.findProjectMemberByEmail(ctx, projectId, "dev1@chainops.example"),
    ).rejects.toBeInstanceOf(UnavailableError);
  });

  it("[C-003] filterCurrentProjectMembers throws UnavailableError, not an empty list", async () => {
    await expect(
      failing.filterCurrentProjectMembers(ctx, projectId, [userId]),
    ).rejects.toBeInstanceOf(UnavailableError);
  });

  it("[C-003] getUserSummaries throws UnavailableError, not an empty map", async () => {
    await expect(failing.getUserSummaries(ctx, [userId])).rejects.toBeInstanceOf(UnavailableError);
  });

  it("[C-003] a blank pusher e-mail answers null without touching the database", async () => {
    await expect(failing.findProjectMemberByEmail(ctx, projectId, "  ")).resolves.toBeNull();
  });
});
