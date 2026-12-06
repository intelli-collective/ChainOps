// C-027 / C-028 / C-029 contract suite: M1 lifecycle hooks (ADR-024, TST-08, TST-11).
// Runs against the stand-in now; the real side is added by the M1 lifecycle ticket.
import type { CallContext, m1, SystemComponent, Tx } from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  m1Ids,
  PipelineLifecycleHooksStandIn,
} from "../../../../test/support/stand-ins/m1/index.js";
import { STAND_IN_CORRELATION_ID } from "../../../../test/support/stand-ins/m5/index.js";

type PipelineLifecycleHooks = m1.PipelineLifecycleHooks;

const tx = {} as Tx;
const projectId = fx.project.chainVault.id;
const organizationId = fx.org.chainOpsTeam.id;
const systemCtx = (component: SystemComponent): CallContext => ({
  actor: { kind: "system", component },
  organizationId,
  projectId,
  correlationId: STAND_IN_CORRELATION_ID,
});
const archiveCtx = systemCtx("m5.archive");
const deleteCtx = systemCtx("m5.org-delete");

const hooksContract = defineContractSuite<PipelineLifecycleHooks>(
  "PipelineLifecycleHooks",
  (hooks) => {
    it("[C-027] cancels the project's queued runs, and nothing the second time", async () => {
      const subject = hooks();
      expect(await subject.cancelQueuedForArchiveInTx(tx, archiveCtx, projectId)).toEqual({
        cancelledRunIds: [m1Ids.run129],
      });
      expect(await subject.cancelQueuedForArchiveInTx(tx, archiveCtx, projectId)).toEqual({
        cancelledRunIds: [],
      });
    });

    it("[C-028] destroys every wallet key of the project once", async () => {
      const subject = hooks();
      expect(await subject.destroyKeysForProjectInTx(tx, deleteCtx, projectId)).toEqual({
        destroyedKeyCount: 2,
      });
      expect(await subject.destroyKeysForProjectInTx(tx, deleteCtx, projectId)).toEqual({
        destroyedKeyCount: 0,
      });
    });

    it("[C-029] unlinks the organization's installation, then reports none", async () => {
      const subject = hooks();
      expect(await subject.unlinkOrgInstallationInTx(tx, deleteCtx, organizationId)).toEqual({
        installationId: m1Ids.installation,
      });
      expect(await subject.unlinkOrgInstallationInTx(tx, deleteCtx, organizationId)).toEqual({
        installationId: null,
      });
    });
  },
);

hooksContract("stand-in", () => new PipelineLifecycleHooksStandIn());
