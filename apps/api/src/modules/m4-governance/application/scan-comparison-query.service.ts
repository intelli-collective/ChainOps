// What changed since the previous succeeded scan of the branch (#538), matched by fingerprint.
import { Injectable } from "@nestjs/common";
import { type CallContext, type ProjectId, type ScanId } from "@chainops/contracts";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { compareScans, comparability, type FindingGroup } from "../domain/scan-comparison.js";
import type { ScanComparisonResponse } from "../http/project-scans.schema.js";
import { ScanInsightRepository } from "../infra/scan-insight.repository.js";
import { ProjectScansQueryService } from "./project-scans-query.service.js";

type Observation = Awaited<ReturnType<ScanInsightRepository["observationsOf"]>>[number];

@Injectable()
export class ScanComparisonQueryService {
  constructor(
    private readonly scans: ProjectScansQueryService,
    private readonly insight: ScanInsightRepository,
  ) {}

  async get(
    ctx: CallContext,
    projectId: ProjectId,
    scanId: ScanId,
  ): Promise<ScanComparisonResponse> {
    const scan = await this.scans.get(ctx, projectId, scanId);
    if (scan.status !== "succeeded") {
      return { comparison: { comparable: false, reason: "scan_not_succeeded" } };
    }
    try {
      const baselines = await this.insight.baselines(projectId, [scanId]);
      const baseline = baselines.get(scanId);
      if (!baseline) return { comparison: { comparable: false, reason: "no_baseline" } };
      const [now, before] = await Promise.all([
        this.insight.observationsOf(projectId, scanId),
        this.insight.observationsOf(projectId, baseline.id),
      ]);
      const refs = await this.insight.observationRefs(projectId, [scanId, baseline.id]);
      const versions = (id: ScanId) => (refs.get(id) ?? []).map((ref) => ref.fingerprintVersion);
      const verdict = comparability(
        {
          status: scan.status,
          toolVersion: scan.slitherVersion,
          fingerprintVersions: versions(scanId),
        },
        {
          status: baseline.status,
          toolVersion: baseline.toolVersion,
          fingerprintVersions: versions(baseline.id),
        },
      );
      if (!verdict.comparable) return { comparison: verdict };
      const result = compareScans(now, before);
      const show = (from: ScanId) => (group: FindingGroup<Observation>) => ({
        scanId: from,
        ordinal: group.observation.ordinal,
        fingerprint: group.observation.fingerprint,
        detector: group.observation.detector,
        severity: group.observation.severity,
        title: group.observation.title,
        file: group.observation.file,
        line: group.observation.line,
        contract: group.observation.contract,
        occurrences: group.occurrences,
      });
      const [baselineSummary] = await this.scans.summaries(ctx, projectId, [baseline.id]);
      return {
        comparison: {
          comparable: true,
          caveats: [...verdict.caveats],
          baseline: {
            scanId: baseline.id,
            runNumber: baselineSummary?.runNumber ?? null,
            branch: baseline.branch,
            commitSha: baseline.commitSha,
            startedAt: baseline.startedAt.toISOString(),
          },
          added: result.added.map(show(scanId)),
          persistent: result.persistent.map(show(scanId)),
          fixed: result.fixed.map(show(baseline.id)),
        },
      };
    } catch (error) {
      throw new UnavailableError("database", { cause: error });
    }
  }
}
