// C-003 contract suite: M5 CallContextFactory (ADR-002 rule 8, BE-20, TST-11).
// `fromRequest` needs a real session, so the suite pins `forSystem` only; the real-service
// ticket adds the real side and its own `fromRequest` tests.
import type { CorrelationId, m5 } from "@chainops/contracts";
import { expect, it } from "vitest";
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

it("[C-003] stand-in fromRequest returns the configured context", async () => {
  const f = new CallContextFactoryStandIn();
  expect(await f.fromRequest({})).toEqual(developerCtx);
  const pmCtx = { ...developerCtx, actor: { kind: "user", userId: fx.user.pm.id } } as const;
  f.setRequestContext(pmCtx);
  expect(await f.fromRequest({})).toEqual(pmCtx);
});
