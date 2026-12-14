import Link from "next/link";
import { links, type ProjectId } from "@chainops/contracts";
import { ArtifactsPanel } from "./artifacts-panel";
import { RunTabs } from "./run-tabs";
import styles from "./artifacts.module.css";

/** The run's Artifacts tab (Figma 6290:40949). Thin: the data is read by the panel. */
export function RunArtifactsScreen({
  orgSlug,
  projectId,
  runNumber,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
  readonly runNumber: number;
}) {
  const project = projectId as ProjectId;
  return (
    <div className={styles.screen}>
      <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
        <Link href={links.builds(orgSlug, project)}>Pipelines</Link>
        <span aria-hidden="true">›</span>
        <Link href={links.run(orgSlug, project, runNumber)}>Pipeline Run #{runNumber}</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">Artifacts</span>
      </nav>
      <h1>Pipeline Run #{runNumber}</h1>
      <RunTabs orgSlug={orgSlug} projectId={projectId} runNumber={runNumber} current="artifacts" />
      <ArtifactsPanel orgSlug={orgSlug} projectId={projectId} runNumber={runNumber} />
      <Link className={styles.back} href={links.builds(orgSlug, project)}>
        ← All pipeline runs
      </Link>
    </div>
  );
}
