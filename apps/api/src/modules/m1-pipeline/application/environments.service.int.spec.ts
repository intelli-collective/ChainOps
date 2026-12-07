import { ConfigService } from "@nestjs/config";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { realAudit } from "../../../../test/support/m5/audit-real.js";
import { realPermissions, seedTenancy } from "../../../../test/support/m5/permission-real.js";
import { PermissionStandIn, userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { DataEncryptionService } from "../infra/crypto/envelope-encryption.js";
import { EnvironmentsRepository } from "../infra/environments.repository.js";
import { environments } from "../infra/tables/environments.table.js";
import { type ChainIdProbe, EnvironmentsService } from "./environments.service.js";

const INSTALL_ID = "00000000-0000-4000-8000-000000000000";
const DATA_KEY = randomBytes(32).toString("base64");
const ORG_ID = fx.org.chainOpsTeam.id;
const PROJECT_ID = fx.project.chainVault.id;
const PM_CTX = { ...userCtx(fx.user.pm.id), organizationId: ORG_ID, projectId: PROJECT_ID };
const DEV_CTX = {
  ...userCtx(fx.user.developer.id),
  organizationId: ORG_ID,
  projectId: PROJECT_ID,
};
const SEPOLIA_RPC_URL = "https://rpc.example.invalid/v3/<SEPOLIA_RPC_KEY>";

function makeConfig(allowPrivateRpc = false): ConfigService {
  return new ConfigService({
    CHAINOPS_INSTALL_ID: INSTALL_ID,
    CHAINOPS_DATA_KEY: DATA_KEY,
    CHAINOPS_LOCAL_RPC_URL: "http://hardhat-node:8545",
    CHAINOPS_ALLOW_PRIVATE_RPC: allowPrivateRpc,
  });
}

function makeDb(tx: Tx): DatabaseService {
  return {
    withTransaction: <T>(op: (t: Tx) => Promise<T>) => op(tx),
  } as unknown as DatabaseService;
}

function makeService(
  tx: Tx,
  chainId: bigint,
  options: { useStandInPermissions?: PermissionStandIn; allowPrivateRpc?: boolean } = {},
) {
  const config = makeConfig(options.allowPrivateRpc);
  const crypto = new DataEncryptionService(config);
  const probe: ChainIdProbe = { readChainId: () => Promise.resolve(chainId) };
  const service = new EnvironmentsService(
    makeDb(tx),
    new EnvironmentsRepository(),
    crypto,
    config,
    options.useStandInPermissions ?? realPermissions(tx),
    realAudit(tx),
    probe,
  );
  return { service, crypto };
}

describe("EnvironmentsService (T-M1-025)", () => {
  it("[AC-T-M1-025] creates local_hardhat and encrypted sepolia environments, and never exposes rpcUrl in view or audit", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const { service: localSvc } = makeService(tx, 31337n);
      const localRes = await localSvc.createEnvironment(PM_CTX, ORG_ID, PROJECT_ID, {
        name: "Local",
        network: "local_hardhat",
      });
      expect(localRes.ok).toBe(true);
      if (!localRes.ok) return;
      expect(localRes.value).toMatchObject({
        name: "Local",
        network: "local_hardhat",
        chainId: "31337",
        confirmations: 1,
        connectionStatus: "reachable",
      });

      const { service: sepoliaSvc, crypto } = makeService(tx, 11155111n);
      const sepoliaRes = await sepoliaSvc.createEnvironment(PM_CTX, ORG_ID, PROJECT_ID, {
        name: "Sepolia",
        network: "sepolia",
        rpcUrl: SEPOLIA_RPC_URL,
        explorerUrl: "https://sepolia.etherscan.io",
      });
      expect(sepoliaRes.ok).toBe(true);
      if (!sepoliaRes.ok) return;
      expect(JSON.stringify(sepoliaRes.value)).not.toContain(SEPOLIA_RPC_URL);
      expect(JSON.stringify(sepoliaRes.value)).not.toContain("<SEPOLIA_RPC_KEY>");

      const [storedLocal] = await tx
        .select()
        .from(environments)
        .where(eq(environments.id, localRes.value.id));
      expect(storedLocal?.rpcUrlCiphertext).toBeNull();

      const [storedSepolia] = await tx
        .select()
        .from(environments)
        .where(eq(environments.id, sepoliaRes.value.id));
      expect(storedSepolia?.rpcUrlCiphertext).toMatch(/^v1\.k1\./);
      expect(storedSepolia?.rpcUrlCiphertext).not.toContain(SEPOLIA_RPC_URL);
      expect(
        crypto.decrypt(
          "rpc-url",
          {
            table: "pipeline.environments",
            column: "rpc_url_ciphertext",
            rowId: sepoliaRes.value.id,
          },
          storedSepolia!.rpcUrlCiphertext!,
        ),
      ).toBe(SEPOLIA_RPC_URL);

      const audits = await realAudit(tx).listRecentForProject(PM_CTX, PROJECT_ID, 10);
      expect(audits).toHaveLength(2);
      expect(JSON.stringify(audits)).not.toContain(SEPOLIA_RPC_URL);
      const sepoliaAudit = audits.find(
        (e) => e.action === "m1.environment.created" && e.resource.id === sepoliaRes.value.id,
      );
      expect(sepoliaAudit).toMatchObject({
        action: "m1.environment.created",
        details: {
          environmentId: sepoliaRes.value.id,
          name: "Sepolia",
          network: "sepolia",
          chainId: 11155111,
        },
      });
    }));

  it("[AC-T-M1-025] refuses wrong chain ID with M1_ENVIRONMENT_WRONG_CHAIN and private/http RPC URLs", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const { service } = makeService(tx, 1n);

      const wrong = await service.createEnvironment(PM_CTX, ORG_ID, PROJECT_ID, {
        name: "Sepolia",
        network: "sepolia",
        rpcUrl: SEPOLIA_RPC_URL,
      });
      expect(wrong.ok).toBe(false);
      if (!wrong.ok) expect(wrong.error.code).toBe("M1_ENVIRONMENT_WRONG_CHAIN");

      const ssrf = await service.createEnvironment(PM_CTX, ORG_ID, PROJECT_ID, {
        name: "BadSepolia",
        network: "sepolia",
        rpcUrl: "http://169.254.169.254/latest/meta-data",
      });
      expect(ssrf.ok).toBe(false);
      if (!ssrf.ok) expect(ssrf.error.code).toBe("M1_ENVIRONMENT_RPC_URL_REJECTED");

      expect(await tx.select().from(environments)).toHaveLength(0);
    }));

  it("[AC-T-M1-025] refuses role without environment.edit and archived project", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const { service } = makeService(tx, 31337n);

      await expect(
        service.createEnvironment(DEV_CTX, ORG_ID, PROJECT_ID, {
          name: "Local",
          network: "local_hardhat",
        }),
      ).rejects.toMatchObject({ reason: "ROLE_INSUFFICIENT" });

      const { service: archivedSvc } = makeService(tx, 31337n, {
        useStandInPermissions: new PermissionStandIn({
          deny: { "environment.edit": "PROJECT_ARCHIVED" },
        }),
      });

      await expect(
        archivedSvc.createEnvironment(PM_CTX, ORG_ID, PROJECT_ID, {
          name: "Local",
          network: "local_hardhat",
        }),
      ).rejects.toMatchObject({ reason: "PROJECT_ARCHIVED" });
    }));
});
