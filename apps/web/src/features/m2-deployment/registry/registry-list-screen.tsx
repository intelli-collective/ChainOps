"use client";

import Link from "next/link";
import { type ProjectId, links } from "@chainops/contracts";
import { ArrowLeft } from "lucide-react";
import { ErrorDisplay, retryAfterSeconds, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { Button } from "#ui/button";
import { Empty, ErrorPanel, Loading } from "#ui/screen-states";
import { StatusBadge } from "#ui/status-badge";
import { REGISTRY_ERROR_MESSAGES, networkLabel, shortHex, watcherLabel } from "./registry";
import { useRegistryList } from "./use-registry";
import styles from "./registry.module.css";

export function RegistryListScreen({
  orgSlug,
  projectId,
}: {
  readonly orgSlug: string;
  readonly projectId: ProjectId;
}) {
  const {
    data,
    error,
    isPending,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
  } = useRegistryList(projectId);

  if (isPending) return <Loading message="Loading contract registry…" />;
  if (!data) {
    const failed = error instanceof ApiResponseError ? error : undefined;
    return (
      <section className={styles.root} aria-labelledby="registry-heading">
        <h1 id="registry-heading">Contract Registry</h1>
        {failed?.problem ? (
          <ErrorDisplay
            problem={failed.problem as ProblemDetails}
            tables={[REGISTRY_ERROR_MESSAGES]}
            retryAfter={retryAfterSeconds(failed.response.headers.get("Retry-After"))}
          />
        ) : (
          <ErrorPanel title="Could not load contract registry" message="Try again shortly." />
        )}
      </section>
    );
  }

  const items = data.pages.flatMap((page) => page.items);

  return (
    <section className={styles.root} aria-labelledby="registry-heading">
      <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
        <Link
          href={links.deployments(orgSlug, projectId)}
          className={styles.backChip}
          aria-label="Back to Deployments"
        >
          <ArrowLeft size={14} aria-hidden="true" />
        </Link>
        <Link href={links.deployments(orgSlug, projectId)} className={styles.link}>
          Deploy
        </Link>
        <span aria-hidden="true">&gt;</span>
        <span>Contract Registry</span>
      </nav>

      <header className={styles.header}>
        <h1 id="registry-heading">Contract Registry</h1>
        <p className={styles.subtitle}>View deployed contracts and their versions.</p>
      </header>

      {items.length === 0 ? (
        <Empty
          title="No contracts in registry"
          message="Confirmed deployments that complete registry sync will appear here."
        />
      ) : (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Version</th>
                  <th>Address</th>
                  <th>Network</th>
                  <th>Status</th>
                  <th>Watcher</th>
                  <th>Linked Release</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Link
                        className={styles.link}
                        href={links.registryEntry(orgSlug, projectId, item.id)}
                      >
                        {item.contractName}
                      </Link>
                    </td>
                    <td>v{item.version}</td>
                    <td className={styles.mono}>
                      <Link
                        className={styles.link}
                        href={links.registryEntry(orgSlug, projectId, item.id)}
                      >
                        {shortHex(item.address)}
                      </Link>
                    </td>
                    <td>{networkLabel(item.network)}</td>
                    <td>
                      <StatusBadge domain="registryStatus" value={item.status} />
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
                ))}
              </tbody>
            </table>
          </div>
          {hasNextPage && (
            <div>
              <Button
                variant="secondary"
                disabled={isFetchingNextPage}
                onClick={() => void fetchNextPage()}
              >
                {isFetchingNextPage ? "Loading…" : "Load more"}
              </Button>
              {isFetchNextPageError && !isFetchingNextPage && (
                <p role="alert">Could not load more contracts. Try again.</p>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
