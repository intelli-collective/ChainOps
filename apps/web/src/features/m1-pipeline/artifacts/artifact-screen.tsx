"use client";
import { LocalTime } from "#ui/local-time";
import Link from "next/link";
import Image from "next/image";
import { links, type ProjectId } from "@chainops/contracts";
import { CopyButton } from "#ui/copy-button";
import { Loading } from "#ui/screen-states";
import { compiledFileName, kindLabels } from "./artifacts";
import { fileName, formatBytes, runState, shortCommit } from "./project-artifacts";
import { Problem } from "./problem";
import { useArtifact } from "./use-project-artifacts";
import styles from "./artifacts.module.css";

/** One artifact: what it is, where it came from and its fingerprint (Figma 6290:44048). */
export function ArtifactScreen({
  orgSlug,
  projectId,
  artifactId,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
  readonly artifactId: string;
}) {
  const project = projectId as ProjectId;
  const query = useArtifact(projectId, artifactId);
  if (query.isPending) return <Loading message="Loading artifact…" />;
  if (query.isError)
    return (
      <Problem
        error={query.error}
        retry={() => void query.refetch()}
        title="The artifact could not be loaded"
      />
    );
  const artifact = query.data;
  const { run, bytecodeBytes } = artifact;
  const verified = artifact.integrity === "verified";
  const list = links.artifacts(orgSlug, project);
  const runHref = links.run(orgSlug, project, run.runNumber);
  return (
    <section className={styles.screen} aria-labelledby="artifact-heading">
      <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
        <Link href={list} aria-label="Back to all artifacts">
          <Image src="/pipeline/back.svg" width={30} height={30} alt="" />
        </Link>
        <Link href={list}>Artifacts</Link>
        <span aria-hidden="true">›</span>
        <Link href={runHref}>Run #{run.runNumber}</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">{artifact.contractName}</span>
      </nav>
      <div className={styles.titleRow}>
        <h1 id="artifact-heading">{artifact.contractName}</h1>
        <Link className={styles.viewRun} href={runHref}>
          ← View run
        </Link>
      </div>
      <p className={styles.intro}>
        Build successful · SHA-256 {verified ? "verified" : "check failed"} · Pipeline run #
        {run.runNumber} {runState(run)} · Kind: {kindLabels[artifact.kind]}
      </p>
      {!verified && (
        <p className={styles.alert} role="alert">
          The stored file could not be verified against its SHA-256 and was refused.
        </p>
      )}
      <div className={styles.card}>
        <h2>Artifact identity &amp; integrity</h2>
        <p className={styles.muted}>
          {compiledFileName(artifact.contractName)} • Built{" "}
          {<LocalTime value={artifact.createdAt} display="date" />}
        </p>
        <dl className={styles.facts}>
          <div>
            <dt>Contract</dt>
            <dd title={artifact.sourcePath}>{fileName(artifact.sourcePath)}</dd>
          </div>
          <div>
            <dt>Commit SHA</dt>
            <dd className={styles.hash}>
              <code title={run.commitSha ?? undefined}>{shortCommit(run.commitSha)}</code>
              {run.commitSha && <CopyButton value={run.commitSha} label="Copy commit SHA" />}
            </dd>
          </div>
          <div>
            <dt>Pipeline run</dt>
            <dd>
              <Link href={runHref}>#{run.runNumber}</Link>
            </dd>
          </div>
          <div>
            <dt>Compiler</dt>
            <dd>solc {artifact.compilerVersion}</dd>
          </div>
          <div>
            <dt>Kind</dt>
            <dd>{kindLabels[artifact.kind]}</dd>
          </div>
          <div>
            <dt>Size</dt>
            <dd>
              {bytecodeBytes === null
                ? "—"
                : `Creation ${formatBytes(bytecodeBytes.creation)}${
                    bytecodeBytes.deployed === null
                      ? ""
                      : ` · deployed ${formatBytes(bytecodeBytes.deployed)}`
                  }`}
            </dd>
          </div>
        </dl>
        <div className={styles.fingerprint}>
          <span>Artifact fingerprint · SHA-256</span>
          <span className={styles.hash}>
            <code>{artifact.sha256}</code>
            <CopyButton value={artifact.sha256} label="Copy SHA-256" />
            <span className={verified ? styles.deployable : styles.failed}>
              {verified ? "Verified" : "Check failed"}
            </span>
          </span>
        </div>
      </div>
    </section>
  );
}
