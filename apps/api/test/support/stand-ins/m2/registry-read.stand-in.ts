// Stand-in for M2's C-026 Registry and deployment reads (TST-10, TST-11; ADR-027 rule 3.6).
// In memory only: tests seed release evidence entries and deployment summaries via constructor.
import type {
  CallContext,
  EnvironmentId,
  m2,
  ProjectId,
  RegistryEntryId,
  Result,
} from "@chainops/contracts";

type DeploymentSummary = m2.DeploymentSummary;
type LatestRelease = m2.LatestRelease;
type RegistryReadService = m2.RegistryReadService;
type ReleaseEvidence = m2.ReleaseEvidence;

export interface RegistryEntrySeed {
  readonly projectId: ProjectId;
  readonly evidence: ReleaseEvidence;
}

export interface DeploymentSummarySeed {
  readonly projectId: ProjectId;
  readonly summary: DeploymentSummary;
}

export interface RegistryReadSeed {
  readonly entries?: ReadonlyArray<RegistryEntrySeed>;
  readonly deployments?: ReadonlyArray<DeploymentSummarySeed>;
}

export class RegistryReadStandIn implements RegistryReadService {
  private readonly entriesById: ReadonlyMap<RegistryEntryId, RegistryEntrySeed>;
  private readonly entries: ReadonlyArray<RegistryEntrySeed>;
  private readonly deployments: ReadonlyArray<DeploymentSummarySeed>;

  constructor(seed: RegistryReadSeed = {}) {
    this.entries = [...(seed.entries ?? [])];
    this.entriesById = new Map(this.entries.map((e) => [e.evidence.registryEntryId, e]));
    this.deployments = [...(seed.deployments ?? [])];
  }

  getReleaseEvidence(
    _ctx: CallContext,
    registryEntryId: RegistryEntryId,
  ): Promise<Result<ReleaseEvidence>> {
    const entry = this.entriesById.get(registryEntryId);
    if (!entry) {
      return Promise.resolve({
        ok: false,
        error: {
          category: "notFound",
          code: "PLATFORM_NOT_FOUND",
          message: "Not found, or you don't have access.",
        },
      });
    }
    return Promise.resolve({ ok: true, value: entry.evidence });
  }

  listActiveReleases(
    _ctx: CallContext,
    projectId: ProjectId,
  ): Promise<ReadonlyArray<ReleaseEvidence>> {
    return Promise.resolve(
      this.entries
        .filter((entry) => entry.projectId === projectId && entry.evidence.lifecycle === "active")
        .map((entry) => entry.evidence)
        .sort(
          (a, b) =>
            b.confirmedAt.localeCompare(a.confirmedAt) ||
            b.version - a.version ||
            b.registryEntryId.localeCompare(a.registryEntryId),
        ),
    );
  }

  listLatestReleases(
    _ctx: CallContext,
    projectId: ProjectId,
  ): Promise<ReadonlyArray<LatestRelease>> {
    // ADR-027 rule 3.5: newest Active entry per environment; Superseded / Local-reset never "latest".
    const latestByEnv = new Map<EnvironmentId, ReleaseEvidence>();
    for (const { projectId: pId, evidence } of this.entries) {
      if (pId !== projectId || evidence.lifecycle !== "active") continue;
      const existing = latestByEnv.get(evidence.environmentId);
      if (!existing || evidence.confirmedAt > existing.confirmedAt) {
        latestByEnv.set(evidence.environmentId, evidence);
      }
    }
    return Promise.resolve(
      [...latestByEnv.entries()].map(([environmentId, release]) => ({
        environmentId,
        release,
      })),
    );
  }

  // ASSUMPTION: one latest attempt per environment; if C-026 means last N, change the reducer and the suite.
  getLatestDeployments(
    _ctx: CallContext,
    projectId: ProjectId,
  ): Promise<ReadonlyArray<DeploymentSummary>> {
    const latestByEnv = new Map<EnvironmentId, DeploymentSummary>();
    for (const { projectId: pId, summary } of this.deployments) {
      if (pId !== projectId) continue;
      const existing = latestByEnv.get(summary.environmentId);
      if (!existing || summary.requestedAt > existing.requestedAt) {
        latestByEnv.set(summary.environmentId, summary);
      }
    }
    return Promise.resolve([...latestByEnv.values()]);
  }
}
