"use client";

import Link from "next/link";
import { type ProjectId, links } from "@chainops/contracts";
import { StatusBadge } from "#ui/status-badge";
import { networkLabel, shortHex, watcherLabel, type RegistryListItem } from "./registry";
import styles from "./registry.module.css";

export function RegistryTable({
  orgSlug,
  projectId,
  items,
  latestId,
}: {
  readonly orgSlug: string;
  readonly projectId: ProjectId;
  readonly items: ReadonlyArray<RegistryListItem>;
  /** Entry to mark "Latest" (the versions tab). */
  readonly latestId?: string | null;
}) {
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Name</th>
            <th>Version</th>
            <th>Address</th>
            <th>Network</th>
            <th>Status</th>
            <th>Monitoring</th>
            <th>Linked Release</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const reset = item.status === "local_network_reset";
            const entryHref = links.registryEntry(orgSlug, projectId, item.id);
            return (
              <tr key={item.id} className={reset ? styles.resetRow : undefined}>
                <td>
                  <Link className={styles.link} href={entryHref}>
                    {item.contractName}
                  </Link>
                </td>
                <td>
                  v{item.version}
                  {item.id === latestId && <span className={styles.latestBadge}>Latest</span>}
                </td>
                <td className={styles.mono}>
                  <Link className={styles.link} href={entryHref}>
                    {shortHex(item.address)}
                  </Link>
                </td>
                <td>{networkLabel(item.network)}</td>
                <td>
                  <StatusBadge domain="registryStatus" value={item.status} />
                  {reset && (
                    <>
                      {" "}
                      <Link className={styles.link} href={links.deployments(orgSlug, projectId)}>
                        Redeploy
                      </Link>
                    </>
                  )}
                </td>
                <td>{watcherLabel(item.watcher)}</td>
                <td className={styles.mono}>
                  {item.linkedRelease
                    ? item.linkedRelease.commitSha
                      ? `${shortHex(item.linkedRelease.commitSha, 7, 0)} · #${item.linkedRelease.runNumber}`
                      : `#${item.linkedRelease.runNumber}`
                    : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
