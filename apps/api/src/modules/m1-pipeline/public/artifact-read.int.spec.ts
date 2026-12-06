// C-017 contract suite: artifact reads (ADR-026 rule 9, TST-11).
// Runs against the stand-in now; the real side is added by the M1 artifact ticket.
import type { m1 } from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { ArtifactReadServiceStandIn, m1Ids } from "../../../../test/support/stand-ins/m1/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";

type ArtifactReadService = m1.ArtifactReadService;

const ctx = userCtx(fx.user.developer.id);

const artifactContract = defineContractSuite<ArtifactReadService>(
  "ArtifactReadService",
  (artifacts) => {
    it("[C-017] lists the artifacts of a run with their Kind", async () => {
      const result = await artifacts().listForRun(ctx, m1Ids.run128);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.map((ref) => [ref.contractName, ref.kind])).toEqual([
        ["Escrow", "deployable"],
        ["MockToken", "test_only"],
      ]);
    });

    it("[C-017] a run not in scope is not found", async () => {
      expect(await artifacts().listForRun(ctx, m1Ids.unknownRun)).toMatchObject({
        ok: false,
        error: { code: "PLATFORM_NOT_FOUND" },
      });
    });

    it("[C-017] returns the validated ABI of an artifact", async () => {
      const result = await artifacts().get(ctx, m1Ids.escrowArtifact);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.abi.some((item) => item.type === "constructor")).toBe(true);
    });

    it("[C-017] returns deployable bytes for a Deployable artifact", async () => {
      const result = await artifacts().getDeployableArtifact(ctx, m1Ids.escrowArtifact);
      expect(result).toMatchObject({ ok: true, value: { kind: "deployable" } });
      if (result.ok) expect(result.value.creationBytecode).toMatch(/^0x[0-9a-f]+$/);
    });

    it("[C-017] refuses a Test only artifact with M1_ARTIFACT_NOT_DEPLOYABLE", async () => {
      expect(await artifacts().getDeployableArtifact(ctx, m1Ids.mockArtifact)).toMatchObject({
        ok: false,
        error: { category: "ineligible", code: "M1_ARTIFACT_NOT_DEPLOYABLE" },
      });
    });

    it("[C-017] an unknown artifact is not found", async () => {
      expect(await artifacts().get(ctx, m1Ids.unknownArtifact)).toMatchObject({
        ok: false,
        error: { code: "PLATFORM_NOT_FOUND" },
      });
    });
  },
);

artifactContract("stand-in", () => new ArtifactReadServiceStandIn());

it("[C-017] stand-in reports an integrity failure", async () => {
  const artifacts = new ArtifactReadServiceStandIn({ integrityFailures: [m1Ids.escrowArtifact] });
  expect(await artifacts.getDeployableArtifact(ctx, m1Ids.escrowArtifact)).toMatchObject({
    ok: false,
    error: { category: "ineligible", code: "M1_ARTIFACT_INTEGRITY_FAILED" },
  });
});
