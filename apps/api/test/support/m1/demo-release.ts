// M1 rows the demo deployments point at (#203): run #128 with its artifacts, then one history
// environment and wallet per network. Offline fixtures: no RPC URL and no private key.
import type { EnvironmentId } from "@chainops/contracts";
import { ConfigService } from "@nestjs/config";
import { and, eq, inArray, or } from "drizzle-orm";
import type { DemoSeedStep } from "../../../scripts/demo-seed/provision.js";
import { FilesystemArtifactStore } from "../../../src/modules/m1-pipeline/infra/artifact-store.fs.js";
import { recheckStoredArtifact } from "../../../src/modules/m1-pipeline/application/artifact-recheck.js";
import { artifacts } from "../../../src/modules/m1-pipeline/infra/tables/artifacts.table.js";
import { deployerWallets } from "../../../src/modules/m1-pipeline/infra/tables/deployer-wallets.table.js";
import { environments } from "../../../src/modules/m1-pipeline/infra/tables/environments.table.js";
import { pipelineConfigs } from "../../../src/modules/m1-pipeline/infra/tables/pipeline-configs.table.js";
import { pipelineRuns } from "../../../src/modules/m1-pipeline/infra/tables/pipeline-runs.table.js";
import { fx } from "../fixtures/index.js";
import { m1Ids } from "../stand-ins/m1/ids.js";
import { linkRun128Files, run128Sha256 } from "./artifacts.js";
import { demoRunsStep } from "./demo-runs.js";
import { seedRun128, seedRun128Artifacts } from "./runs.js";

const projectId = fx.project.chainVault.id;

/** Run #128, the one release every demo deployment comes from. */
export const demoReleaseStep: DemoSeedStep = {
  async inspect(tx) {
    const configs = await tx
      .select({ id: pipelineConfigs.id })
      .from(pipelineConfigs)
      .where(
        or(
          eq(pipelineConfigs.id, m1Ids.configV1),
          and(eq(pipelineConfigs.projectId, projectId), eq(pipelineConfigs.version, 1)),
        ),
      );
    const runs = await tx
      .select({ id: pipelineRuns.id, projectId: pipelineRuns.projectId })
      .from(pipelineRuns)
      .where(
        or(
          eq(pipelineRuns.id, m1Ids.run128),
          and(eq(pipelineRuns.projectId, projectId), eq(pipelineRuns.runNumber, 128)),
        ),
      );
    const built = await tx
      .select({ id: artifacts.id })
      .from(artifacts)
      .where(inArray(artifacts.id, [m1Ids.escrowArtifact, m1Ids.mockArtifact]));
    if (!configs.length && !runs.length && !built.length) return "empty";
    // A verified older C-05 seed already owns the run and stages; only add the missing artifacts.
    if (!built.length && (await demoRunsStep.inspect(tx)) === "complete") return "empty";
    return configs.length === 1 &&
      configs[0]?.id === m1Ids.configV1 &&
      runs.length === 1 &&
      runs[0]?.id === m1Ids.run128 &&
      runs[0]?.projectId === projectId &&
      built.length === 2
      ? "complete"
      : "conflict";
  },
  async insert(tx) {
    if ((await demoRunsStep.inspect(tx)) === "complete") await seedRun128Artifacts(tx);
    else await seedRun128(tx);
  },
};

/** Where the api and worker keep artifact files; the `demo-seed` service mounts the same volume. */
const DEFAULT_STORAGE_DIR = "/var/lib/chainops/storage";
const demoStore = () =>
  new FilesystemArtifactStore(
    new ConfigService({
      CHAINOPS_STORAGE_DIR: process.env.CHAINOPS_STORAGE_DIR || DEFAULT_STORAGE_DIR,
    }),
  );

/**
 * Real files for run #128's artifacts, so the Artifacts tab shows them as verified and M2 can read
 * their bytes. `seedRun128` only writes rows with placeholder keys. Runs after `demoReleaseStep`.
 * ASSUMPTION: a row whose file is missing, changed or still a placeholder counts as `empty` (the
 * step is not done) so a database seeded before this step existed is repaired on the next run;
 * only a missing row is a `conflict`.
 */
export const demoArtifactFilesStep: DemoSeedStep = {
  async inspect(tx) {
    const rows = await tx
      .select()
      .from(artifacts)
      .where(
        and(
          eq(artifacts.projectId, projectId),
          inArray(artifacts.id, [m1Ids.escrowArtifact, m1Ids.mockArtifact]),
        ),
      );
    if (rows.length !== 2) return "conflict";
    const store = demoStore();
    for (const row of rows) {
      const expected = row.id === m1Ids.escrowArtifact ? run128Sha256.escrow : run128Sha256.mock;
      if (row.sha256 !== expected) return "empty";
      if (!(await recheckStoredArtifact(store, row)).ok) return "empty";
    }
    return "complete";
  },
  async insert(tx) {
    await linkRun128Files(tx, demoStore());
  },
};

const id = (group: string, counter: number) =>
  `019ae000-0000-7000-8000-000000${group}${String(counter).padStart(4, "0")}`;

// ASSUMPTION: own IDs and names, not the stand-in's `m1Ids` "Local Hardhat" and "Sepolia" ones, so
// a later M1 seed of those does not conflict and these fake wallets never block a real deployment.
export const demoEnvironments = {
  local: {
    id: id("11", 1) as EnvironmentId,
    name: "Demo history (Local)",
    network: "local_hardhat",
    chainId: 31337n,
    confirmations: 1,
    walletId: id("10", 1),
    walletAddress: `0x${"d1".repeat(20)}`,
  },
  sepolia: {
    id: id("11", 2) as EnvironmentId,
    name: "Demo history (Sepolia)",
    network: "sepolia",
    chainId: 11155111n,
    confirmations: 2,
    walletId: id("10", 2),
    walletAddress: `0x${"d2".repeat(20)}`,
  },
} as const;

const all = Object.values(demoEnvironments);

export const demoEnvironmentsStep: DemoSeedStep = {
  async inspect(tx) {
    const stored = await tx
      .select({ id: environments.id, projectId: environments.projectId, name: environments.name })
      .from(environments)
      .where(
        or(
          inArray(
            environments.id,
            all.map((entry) => entry.id),
          ),
          and(
            eq(environments.projectId, projectId),
            inArray(
              environments.name,
              all.map((entry) => entry.name),
            ),
          ),
        ),
      );
    const wallets = await tx
      .select({ id: deployerWallets.id })
      .from(deployerWallets)
      .where(
        inArray(
          deployerWallets.id,
          all.map((entry) => entry.walletId),
        ),
      );
    if (!stored.length && !wallets.length) return "empty";
    const ours = all.every((entry) =>
      stored.some((row) => row.id === entry.id && row.projectId === projectId),
    );
    return ours && stored.length === all.length && wallets.length === all.length
      ? "complete"
      : "conflict";
  },
  async insert(tx) {
    await tx.insert(environments).values(
      all.map(({ id: environmentId, name, network, chainId, confirmations }) => ({
        id: environmentId,
        projectId,
        name,
        network,
        chainId,
        confirmations,
        deployRuleSummary: "Demo history only",
        isWatcherAutoStart: false,
        createdByUserId: fx.user.pm.id,
      })),
    );
    await tx.insert(deployerWallets).values(
      all.map((entry) => ({
        id: entry.walletId,
        environmentId: entry.id,
        projectId,
        address: entry.walletAddress,
        generation: 1,
      })),
    );
  },
};
