// Fixed IDs for M1 stand-ins and their contract suites (TST-06). Same UUIDv7 layout as
// ../../fixtures/index.ts.
// ASSUMPTION: the ADR-010 rule 9 rows that M1 owns (repository, config v1, run #128, artifacts,
// environments) are not in the shared fixtures yet; they move there when M1 adds its fixture rows.
// Run #128 has the same ID as the M4 stand-ins' run #128.
import type {
  ArtifactId,
  EnvironmentId,
  GitHubInstallationId,
  JobId,
  PipelineConfigVersionId,
  RepositoryId,
  RunId,
} from "@chainops/contracts";

const id = (group: string, counter: string) =>
  `019ae000-0000-7000-8000-000000${group}${counter.padStart(4, "0")}`;

export const m1Ids = {
  /** Run #128 on `main`, outcome passed (ADR-010 rule 9). */
  run128: id("04", "0128") as RunId,
  /** Run #129 on a feature branch, still queued. */
  run129: id("04", "0129") as RunId,
  /** Run #1 that the wizard creates for a new project. */
  firstRun: id("04", "0001") as RunId,
  unknownRun: id("04", "9999") as RunId,
  /** Escrow, Kind Deployable. */
  escrowArtifact: id("05", "0001") as ArtifactId,
  /** MockToken, Kind Test only. */
  mockArtifact: id("05", "0002") as ArtifactId,
  unknownArtifact: id("05", "9999") as ArtifactId,
  localEnvironment: id("06", "0001") as EnvironmentId,
  sepoliaEnvironment: id("06", "0002") as EnvironmentId,
  unknownEnvironment: id("06", "9999") as EnvironmentId,
  repository: id("07", "0001") as RepositoryId,
  /** Granted to the installation, but has no `main` branch. */
  repositoryWithoutMain: id("07", "0002") as RepositoryId,
  unknownRepository: id("07", "9999") as RepositoryId,
  installation: id("08", "0001") as GitHubInstallationId,
  configV1: id("45", "0001") as PipelineConfigVersionId,
  job: (n: number) => id("09", String(n)) as JobId,
} as const;
