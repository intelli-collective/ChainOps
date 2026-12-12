// C-003 failure behaviour for `fromRequest`: a database failure is 503, never a 404 that would
// hide an outage as "not found". Unit test: the database is a stub.
import type { CorrelationId, UserId } from "@chainops/contracts";
import { describe, expect, it } from "vitest";
import type { CallContextFactory } from "../../../platform/context/call-context.factory.js";
import type { DatabaseService } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import type { OrganizationsRepository } from "../infra/organizations.repository.js";
import type { ProjectsRepository } from "../infra/projects.repository.js";
import { CallContextService } from "./call-context.service.js";

const session = {
  sessionId: "<SESSION_ID_PLACEHOLDER>",
  userId: "019ae000-0000-7000-8000-000000000105" as UserId,
};

const service = new CallContextService(
  {
    db: { transaction: () => Promise.reject(new Error("connection refused")) },
  } as unknown as DatabaseService,
  {} as OrganizationsRepository,
  {} as ProjectsRepository,
  {
    create: () => {
      throw new Error("must not build a context after a failed read");
    },
  } as unknown as CallContextFactory,
);

describe("CallContextService.forUser when the database fails", () => {
  it("[C-003] throws UnavailableError, not PLATFORM_NOT_FOUND", async () => {
    await expect(
      service.forUser({ session, organizationSlug: "chainops-team" }),
    ).rejects.toBeInstanceOf(UnavailableError);
  });

  it("[API-06] a malformed project ID is a 404 before any database read", async () => {
    await expect(
      service.forUser({ session, organizationSlug: "chainops-team", projectId: "not-a-uuid" }),
    ).rejects.toMatchObject({ code: "PLATFORM_NOT_FOUND" });
  });

  it("[S-01] project-only requests report database outages as unavailable", async () => {
    await expect(
      service.forUser({ session, projectId: "019ae000-0000-7000-8000-000000000301" }),
    ).rejects.toBeInstanceOf(UnavailableError);
  });

  it("[S-01] a malformed project-only scope is 404 before any database read", async () => {
    await expect(service.forUser({ session, projectId: "not-a-uuid" })).rejects.toMatchObject({
      code: "PLATFORM_NOT_FOUND",
    });
  });

  it("[C-003] forSystem needs no database and keeps the given correlation ID", () => {
    const correlationId = "019ae000-0000-7000-8000-000000000c13" as CorrelationId;
    expect(
      service.forSystem(
        "m3.watcher",
        { organizationId: "019ae000-0000-7000-8000-000000000201" as never },
        correlationId,
      ),
    ).toMatchObject({ actor: { kind: "system", component: "m3.watcher" }, correlationId });
  });
});
