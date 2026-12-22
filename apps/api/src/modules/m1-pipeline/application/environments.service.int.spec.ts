import { ConfigService } from "@nestjs/config";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { setGovernanceFixtureArchived } from "../../../../test/support/m1/governance-runs.js";
import { realAudit } from "../../../../test/support/m5/audit-real.js";
import { realPermissions, seedTenancy } from "../../../../test/support/m5/permission-real.js";
import { PermissionStandIn, userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import type { m1 } from "@chainops/contracts";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { DataEncryptionService } from "../infra/crypto/envelope-encryption.js";
import { EnvironmentsRepository } from "../infra/environments.repository.js";
import { deployerWallets } from "../infra/tables/deployer-wallets.table.js";
import { environments } from "../infra/tables/environments.table.js";
import { EnvironmentConnectionService } from "./environment-connection.service.js";
import { EnvironmentsService } from "./environments.service.js";
import { type ChainIdProbe, FetchChainIdProbe } from "../infra/rpc/rpc-probes.js";
import { type DnsLookup } from "../infra/rpc/rpc-url-policy.js";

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

/** Records `sendInTx` calls; pg-boss itself is tested in platform/queue. */
function recordingQueue() {
  const sendInTx = vi.fn().mockResolvedValue("019ae000-0000-7000-8000-000000000a01");
  return { queue: { sendInTx } as unknown as m1.QueueService, sendInTx };
}

const PUBLIC_DNS: DnsLookup = () => Promise.resolve([{ address: "93.184.216.34" }]);

function makeService(
  tx: Tx,
  chainId: bigint,
  options: {
    useStandInPermissions?: PermissionStandIn;
    allowPrivateRpc?: boolean;
    dnsLookup?: DnsLookup;
    queue?: m1.QueueService;
  } = {},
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
    options.queue ?? recordingQueue().queue,
    probe,
    options.dnsLookup ?? PUBLIC_DNS,
  );
  const connections = new EnvironmentConnectionService(
    makeDb(tx),
    new EnvironmentsRepository(),
    crypto,
    config,
    options.useStandInPermissions ?? realPermissions(tx),
    probe,
    options.dnsLookup ?? PUBLIC_DNS,
  );
  return { service, connections, crypto };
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

  it("[AC-T-M1-026] Sepolia create enqueues m1.generate-wallet in the same transaction; Local create writes the builtin account #0 row", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const { queue, sendInTx } = recordingQueue();

      const { service: sepoliaSvc } = makeService(tx, 11155111n, { queue });
      const sepolia = await sepoliaSvc.createEnvironment(PM_CTX, ORG_ID, PROJECT_ID, {
        name: "Sepolia",
        network: "sepolia",
        rpcUrl: SEPOLIA_RPC_URL,
      });
      expect(sepolia.ok).toBe(true);
      if (!sepolia.ok) return;
      expect(sendInTx).toHaveBeenCalledTimes(1);
      expect(sendInTx).toHaveBeenCalledWith(tx, "m1.generate-wallet", {
        v: 1,
        correlationId: PM_CTX.correlationId,
        actor: { kind: "system", component: "m1.wallet-generator" },
        orgId: ORG_ID,
        projectId: PROJECT_ID,
        environmentId: sepolia.value.id,
        walletGeneration: 1,
        cause: "environment_created",
      });
      // The worker writes the Sepolia row; the API never does.
      expect(
        await tx
          .select()
          .from(deployerWallets)
          .where(eq(deployerWallets.environmentId, sepolia.value.id)),
      ).toHaveLength(0);

      const { service: localSvc } = makeService(tx, 31337n, { queue });
      const local = await localSvc.createEnvironment(PM_CTX, ORG_ID, PROJECT_ID, {
        name: "Local",
        network: "local_hardhat",
      });
      expect(local.ok).toBe(true);
      if (!local.ok) return;
      expect(sendInTx).toHaveBeenCalledTimes(1);
      const localWallets = await tx
        .select()
        .from(deployerWallets)
        .where(eq(deployerWallets.environmentId, local.value.id));
      expect(localWallets).toEqual([
        expect.objectContaining({
          projectId: PROJECT_ID,
          address: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          generation: 1,
          keySource: "builtin",
          privateKeyCiphertext: null,
          status: "active",
        }),
      ]);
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

  it("[AC-201-08] edit and test connection refuse a developer and an archived project", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const { service, connections } = makeService(tx, 31337n);
      const created = await service.createEnvironment(PM_CTX, ORG_ID, PROJECT_ID, {
        name: "Local",
        network: "local_hardhat",
      });
      if (!created.ok) throw new Error("setup failed");
      const id = created.value.id;

      await expect(
        service.updateEnvironment(DEV_CTX, ORG_ID, PROJECT_ID, id, { name: "X" }),
      ).rejects.toMatchObject({ reason: "ROLE_INSUFFICIENT" });
      await expect(
        connections.testConnection(DEV_CTX, ORG_ID, PROJECT_ID, id),
      ).rejects.toMatchObject({
        reason: "ROLE_INSUFFICIENT",
      });

      const { service: archived, connections: archivedConnections } = makeService(tx, 31337n, {
        useStandInPermissions: new PermissionStandIn({
          deny: { "environment.edit": "PROJECT_ARCHIVED" },
        }),
      });
      await expect(
        archived.updateEnvironment(PM_CTX, ORG_ID, PROJECT_ID, id, { name: "X" }),
      ).rejects.toMatchObject({ reason: "PROJECT_ARCHIVED" });
      await expect(
        archivedConnections.testConnection(PM_CTX, ORG_ID, PROJECT_ID, id),
      ).rejects.toMatchObject({
        reason: "PROJECT_ARCHIVED",
      });
    }));

  it("[AC-177-03] lists environments for the PM and a developer, hides nothing on an archived project, and still refuses create", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const { service } = makeService(tx, 31337n);
      const created = await service.createEnvironment(PM_CTX, ORG_ID, PROJECT_ID, {
        name: "Local",
        network: "local_hardhat",
      });
      expect(created.ok).toBe(true);

      for (const ctx of [PM_CTX, DEV_CTX]) {
        const listed = await service.listEnvironments(ctx, ORG_ID, PROJECT_ID);
        expect(listed.map((env) => env.name)).toEqual(["Local"]);
        expect(listed[0]).toMatchObject({
          walletAddress: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          rpcUrlStored: false,
        });
      }

      // Archive is read-only (Permission-Catalogue K5/K6): reads stay open, writes are refused.
      await setGovernanceFixtureArchived(tx, PROJECT_ID, new Date("2026-12-05T10:00:00.000Z"));
      expect(await service.listEnvironments(PM_CTX, ORG_ID, PROJECT_ID)).toHaveLength(1);
      await expect(
        service.createEnvironment(PM_CTX, ORG_ID, PROJECT_ID, {
          name: "Another",
          network: "local_hardhat",
        }),
      ).rejects.toMatchObject({ reason: "PROJECT_ARCHIVED" });
    }));

  it("[AC-177-04] refuses a list from a user who is an org member without a project role", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const { service } = makeService(tx, 31337n);
      const member = {
        ...userCtx(fx.user.member.id),
        organizationId: ORG_ID,
        projectId: PROJECT_ID,
      };
      await expect(service.listEnvironments(member, ORG_ID, PROJECT_ID)).rejects.toMatchObject({
        reason: "NOT_PROJECT_MEMBER",
      });
    }));

  it("[AC-T-M1-025] refuses duplicate environment name with M1_ENVIRONMENT_NAME_TAKEN and writes one audit row", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const { service } = makeService(tx, 31337n);

      const first = await service.createEnvironment(PM_CTX, ORG_ID, PROJECT_ID, {
        name: "Local",
        network: "local_hardhat",
      });
      expect(first.ok).toBe(true);

      const duplicate = await service.createEnvironment(PM_CTX, ORG_ID, PROJECT_ID, {
        name: "Local",
        network: "local_hardhat",
      });
      expect(duplicate.ok).toBe(false);
      if (!duplicate.ok) expect(duplicate.error.code).toBe("M1_ENVIRONMENT_NAME_TAKEN");

      const audits = await realAudit(tx).listRecentForProject(PM_CTX, PROJECT_ID, 10);
      expect(audits).toHaveLength(1);
    }));

  it("[AC-T-M1-025] refuses CGNAT, IPv4-mapped IPv6, and DNS resolving to private IPs", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const { service } = makeService(tx, 11155111n);

      for (const rpcUrl of [
        "https://100.64.0.1/rpc",
        "https://[::ffff:169.254.169.254]/latest/meta-data",
      ]) {
        const res = await service.createEnvironment(PM_CTX, ORG_ID, PROJECT_ID, {
          name: "Sepolia",
          network: "sepolia",
          rpcUrl,
        });
        expect(res.ok).toBe(false);
        if (!res.ok) expect(res.error.code).toBe("M1_ENVIRONMENT_RPC_URL_REJECTED");
      }

      const { service: dnsPrivateSvc } = makeService(tx, 11155111n, {
        dnsLookup: () => Promise.resolve([{ address: "100.64.10.5" }]),
      });
      const dnsRes = await dnsPrivateSvc.createEnvironment(PM_CTX, ORG_ID, PROJECT_ID, {
        name: "SepoliaDns",
        network: "sepolia",
        rpcUrl: SEPOLIA_RPC_URL,
      });
      expect(dnsRes.ok).toBe(false);
      if (!dnsRes.ok) expect(dnsRes.error.code).toBe("M1_ENVIRONMENT_RPC_URL_REJECTED");
    }));

  it("[AC-T-M1-025] FetchChainIdProbe refuses HTTP redirects and responses over 1 MiB", async () => {
    let mode: "redirect" | "oversized" = "redirect";
    const server = createServer((_req, res) => {
      if (mode === "redirect") {
        res.writeHead(302, { location: "http://169.254.169.254/latest/meta-data" });
        res.end();
        return;
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end("x".repeat(1024 * 1024 + 64));
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as AddressInfo).port;
    const probe = new FetchChainIdProbe();
    try {
      await expect(
        probe.readChainId(`http://127.0.0.1:${port}/`, undefined, "local"),
      ).rejects.toMatchObject({
        code: "M1_RPC_UNREACHABLE",
      });
      mode = "oversized";
      await expect(
        probe.readChainId(`http://127.0.0.1:${port}/`, undefined, "local"),
      ).rejects.toMatchObject({
        code: "M1_RPC_ERROR",
      });
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      );
    }
  });
});
