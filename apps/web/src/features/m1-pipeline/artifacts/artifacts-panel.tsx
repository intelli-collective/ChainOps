"use client";
import type { ReactNode } from "react";
import { Check, TriangleAlert } from "lucide-react";
import { CopyButton } from "#ui/copy-button";
import { DataTable, type TableColumn } from "#ui/data-table";
import { Button } from "#ui/button";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { Empty, ErrorPanel, Loading } from "#ui/screen-states";
import {
  type ArtifactItem,
  compiledFileName,
  countLabel,
  formatGenerated,
  kindLabels,
  shortSha256,
} from "./artifacts";
import { useRunArtifacts } from "./use-run-artifacts";
import styles from "./artifacts.module.css";

const columns: readonly [TableColumn<ArtifactItem>, ...TableColumn<ArtifactItem>[]] = [
  {
    id: "contract",
    header: "Contract / source",
    cell: (row) => (
      <span className={styles.identity}>
        <strong>{row.contractName}</strong>
        <span className={styles.source}>{row.sourcePath}</span>
      </span>
    ),
  },
  {
    id: "file",
    header: "Compiled JSON / SHA-256",
    cell: (row) => (
      <span className={styles.identity}>
        <span>{compiledFileName(row.contractName)}</span>
        <span className={styles.hash}>
          <code title={row.sha256} aria-label={`SHA-256 ${row.sha256}`}>
            {shortSha256(row.sha256)}
          </code>
          <CopyButton value={row.sha256} label={`Copy SHA-256 of ${row.contractName}`} />
        </span>
      </span>
    ),
  },
  { id: "compiler", header: "Compiler", cell: (row) => row.compilerVersion },
  {
    id: "kind",
    header: "Kind",
    cell: (row) => (
      <span className={styles.kinds}>
        <span className={row.kind === "deployable" ? styles.deployable : styles.testOnly}>
          {kindLabels[row.kind]}
        </span>
        {row.integrity === "failed" && (
          <span className={styles.failed} role="status">
            <TriangleAlert size={14} aria-hidden="true" /> Integrity check failed
          </span>
        )}
      </span>
    ),
  },
  { id: "generated", header: "Generated", cell: (row) => formatGenerated(row.createdAt) },
];

function Problem({
  error,
  retry,
}: {
  readonly error: unknown;
  readonly retry: () => void;
}): ReactNode {
  const action = (
    <Button variant="secondary" onClick={retry}>
      Try again
    </Button>
  );
  if (
    error instanceof ApiResponseError &&
    error.problem &&
    typeof error.problem === "object" &&
    "code" in error.problem
  ) {
    const gone = error.response.status === 404 || error.response.status === 403;
    return (
      <ErrorDisplay problem={error.problem as ProblemDetails} action={gone ? undefined : action} />
    );
  }
  return (
    <ErrorPanel
      title="Artifacts could not be loaded"
      message="Try again shortly."
      action={action}
    />
  );
}

/** The Artifacts tab of a run: every contract the build produced, with its SHA-256 and Kind. */
export function ArtifactsPanel({
  projectId,
  runNumber,
}: {
  readonly projectId: string;
  readonly runNumber: number;
}) {
  const query = useRunArtifacts(projectId, runNumber);
  if (query.isPending) return <Loading message="Loading artifacts…" />;
  if (query.isError) return <Problem error={query.error} retry={() => void query.refetch()} />;
  const { items } = query.data;
  const failed = items.filter((row) => row.integrity === "failed").length;
  return (
    <section className={styles.panel} aria-labelledby="run-artifacts-heading">
      <div className={styles.heading}>
        <h2 id="run-artifacts-heading">Pipeline Artifacts</h2>
        <span className={styles.count}>{countLabel(items.length)}</span>
      </div>
      {failed > 0 && (
        <p className={styles.alert} role="alert">
          <TriangleAlert size={16} aria-hidden="true" />
          {failed === 1
            ? "1 stored file no longer matches its SHA-256 and was refused."
            : `${failed} stored files no longer match their SHA-256 and were refused.`}
        </p>
      )}
      {items.length === 0 ? (
        <Empty
          title="No artifacts yet"
          message="Artifacts appear here after a build that compiles at least one contract."
        />
      ) : (
        <DataTable
          caption={`Artifacts of run #${query.data.runNumber}`}
          rows={items}
          getRowId={(row) => row.artifactId}
          columns={columns}
        />
      )}
      {items.length > 0 && failed === 0 && (
        <p className={styles.verified}>
          <Check size={14} aria-hidden="true" /> Every stored file matches its SHA-256.
        </p>
      )}
    </section>
  );
}
