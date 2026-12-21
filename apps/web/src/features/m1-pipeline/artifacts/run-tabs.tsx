import Link from "next/link";
import { links, type ProjectId } from "@chainops/contracts";
import styles from "./artifacts.module.css";

export type RunTab = "summary" | "findings" | "policy" | "artifacts";

/**
 * The tab strip of a run (Figma 6290:40980). Only the tabs that have a screen are listed; the
 * run screen adds Build logs, Test logs and Findings here when they exist, and shows this strip
 * with `current="summary"`.
 */
export function RunTabs({
  orgSlug,
  projectId,
  runNumber,
  current,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
  readonly runNumber: number;
  readonly current: RunTab;
}) {
  const project = projectId as ProjectId;
  const run = links.run(orgSlug, project, runNumber);
  const tabs: readonly { id: RunTab; label: string; href: string }[] = [
    { id: "summary", label: "Summary", href: run },
    { id: "findings", label: "Findings", href: `${run}/findings` },
    { id: "policy", label: "Policy", href: `${run}/policy` },
    { id: "artifacts", label: "Artifacts", href: `${run}/artifacts` },
  ];
  return (
    <nav className={styles.tabs} aria-label="Run sections">
      {tabs.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          className={tab.id === current ? styles.tabCurrent : styles.tab}
          aria-current={tab.id === current ? "page" : undefined}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
