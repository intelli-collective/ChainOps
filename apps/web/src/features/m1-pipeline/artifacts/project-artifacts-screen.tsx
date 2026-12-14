"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  type ArtifactId,
  type ArtifactKind,
  ARTIFACT_KIND_VALUES,
  links,
  type ProjectId,
} from "@chainops/contracts";
import { Pagination } from "#ui/pagination";
import { Empty, Loading } from "#ui/screen-states";
import { statusBadges } from "#ui/status-badge-map";
import { compiledFileName, formatGenerated, kindLabels } from "./artifacts";
import { type ArtifactRun, groupByRun, shortCommit } from "./project-artifacts";
import { Problem } from "./problem";
import { useProjectArtifacts } from "./use-project-artifacts";
import styles from "./artifacts.module.css";

const runState = (run: ArtifactRun) =>
  (run.outcome === null
    ? statusBadges.runStatus[run.status][0]
    : statusBadges.runOutcome[run.outcome][0]
  ).toLowerCase();

const artifactCount = (count: number) => `${count} artifact${count === 1 ? "" : "s"}`;

/** Search text, sent once typing pauses. */
function useSettled(value: string, delayMs: number) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return settled;
}

/** Every artifact of the project, grouped by the run that built it (Figma 6290:43883). */
export function ProjectArtifactsScreen({
  orgSlug,
  projectId,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
}) {
  const project = projectId as ProjectId;
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<ArtifactKind | "">("");
  const [runNumber, setRunNumber] = useState<number | null>(null);
  const [limit, setLimit] = useState(10);
  const settled = useSettled(search.trim(), 300);
  // The cursors of the pages opened so far, for one set of filters: a new filter starts again.
  const scope = JSON.stringify([settled, kind, runNumber, limit]);
  const [paging, setPaging] = useState<{ scope: string; cursors: (string | null)[] }>({
    scope,
    cursors: [null],
  });
  const cursors = paging.scope === scope ? paging.cursors : [null];
  const query = useProjectArtifacts(projectId, {
    limit,
    cursor: cursors.at(-1) ?? null,
    kind,
    runNumber,
    search: settled,
  });
  const data = query.data;

  return (
    <section className={styles.screen} aria-labelledby="artifacts-heading">
      <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
        <span>Artifacts</span>
        <span aria-hidden="true">›</span>
        <span aria-current="page">Contract builds</span>
      </nav>
      <h1 id="artifacts-heading">Build Artifacts</h1>
      <p className={styles.intro}>
        Compiled contracts grouped by the run that built them. Artifacts never change; whether one
        can be deployed depends on its run (outcome and approval).
      </p>
      {query.isError ? (
        <Problem error={query.error} retry={() => void query.refetch()} />
      ) : !data ? (
        <Loading message="Loading artifacts…" />
      ) : data.counts.total === 0 ? (
        <Empty
          title="No artifacts yet"
          message="Artifacts appear here after a build that compiles at least one contract."
        />
      ) : (
        <>
          <dl className={styles.metrics}>
            <div>
              <dt>Contract artifacts</dt>
              <dd>{data.counts.total}</dd>
            </div>
            <div>
              <dt>Deployable</dt>
              <dd>{data.counts.deployable}</dd>
            </div>
            <div>
              <dt>Test only</dt>
              <dd>{data.counts.testOnly}</dd>
            </div>
          </dl>
          <div className={styles.tools}>
            <input
              type="search"
              aria-label="Search artifacts"
              placeholder="Search contract, source, JSON or commit…"
              maxLength={100}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <select
              aria-label="Filter by kind"
              value={kind}
              onChange={(event) => setKind(event.target.value as ArtifactKind | "")}
            >
              <option value="">All kinds</option>
              {ARTIFACT_KIND_VALUES.map((value) => (
                <option key={value} value={value}>
                  {kindLabels[value]}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by run"
              value={runNumber ?? ""}
              onChange={(event) =>
                setRunNumber(event.target.value === "" ? null : Number(event.target.value))
              }
            >
              <option value="">All runs</option>
              {data.runNumbers.map((value) => (
                <option key={value} value={value}>
                  Run #{value}
                </option>
              ))}
            </select>
          </div>
          {data.items.length === 0 ? (
            <Empty title="No matching artifacts" message="Change the search or filters." />
          ) : (
            <div className={styles.scroll} role="region" aria-label="Build artifacts" tabIndex={0}>
              <table className={styles.table} aria-busy={query.isFetching || undefined}>
                <caption className={styles.caption}>Build artifacts by run</caption>
                <thead>
                  <tr>
                    <th scope="col">Contract / source</th>
                    <th scope="col">Compiled JSON</th>
                    <th scope="col">Compiler</th>
                    <th scope="col">Kind</th>
                    <th scope="col">Generated</th>
                    <th scope="col">Details</th>
                  </tr>
                </thead>
                {groupByRun(data.items).map(({ first, items }) => (
                  <tbody key={first.run.runNumber}>
                    <tr className={styles.group}>
                      <th scope="rowgroup" colSpan={6}>
                        <span className={styles.groupLine}>
                          <span>
                            Run #{first.run.runNumber} · Commit {shortCommit(first.run.commitSha)} ·{" "}
                            {formatGenerated(first.createdAt)}
                          </span>
                          <span className={styles.groupState}>
                            {artifactCount(first.run.artifactCount)} · Run #{first.run.runNumber}{" "}
                            {runState(first.run)}
                          </span>
                          <Link
                            className={styles.viewRun}
                            href={links.run(orgSlug, project, first.run.runNumber)}
                          >
                            View run #{first.run.runNumber} →
                          </Link>
                        </span>
                      </th>
                    </tr>
                    {items.map((item) => (
                      <tr key={item.artifactId}>
                        <td>
                          <span className={styles.identity}>
                            <strong>{item.contractName}</strong>
                            <span className={styles.source}>{item.sourcePath}</span>
                          </span>
                        </td>
                        <td>{compiledFileName(item.contractName)}</td>
                        <td>{item.compilerVersion}</td>
                        <td>
                          <span
                            className={
                              item.kind === "deployable" ? styles.deployable : styles.testOnly
                            }
                          >
                            {kindLabels[item.kind]}
                          </span>
                        </td>
                        <td>{formatGenerated(item.createdAt)}</td>
                        <td>
                          <Link
                            className={styles.record}
                            href={links.artifact(orgSlug, project, item.artifactId as ArtifactId)}
                            aria-label={`View record of ${item.contractName}, run #${item.run.runNumber}`}
                          >
                            View record →
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            </div>
          )}
          <div className={styles.footer}>
            <label>
              Results per page{" "}
              <select value={limit} onChange={(event) => setLimit(Number(event.target.value))}>
                {[10, 25, 50].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            <Pagination
              label="Artifact pages"
              busy={query.isFetching}
              positionLabel={`Page ${cursors.length}`}
              rangeLabel={`Showing ${artifactCount(data.items.length)} on this page`}
              previous={
                cursors.length > 1
                  ? () => setPaging({ scope, cursors: cursors.slice(0, -1) })
                  : undefined
              }
              next={
                data.nextCursor
                  ? () => setPaging({ scope, cursors: [...cursors, data.nextCursor] })
                  : undefined
              }
            />
          </div>
        </>
      )}
    </section>
  );
}
