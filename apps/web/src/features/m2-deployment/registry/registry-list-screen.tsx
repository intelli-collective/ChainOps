"use client";

import { useState } from "react";
import Link from "next/link";
import { type ProjectId, links } from "@chainops/contracts";
import { ArrowLeft } from "lucide-react";
import { ErrorDisplay, retryAfterSeconds, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { Button } from "#ui/button";
import { Empty, ErrorPanel, Loading } from "#ui/screen-states";
import {
  REGISTRY_ERROR_MESSAGES,
  REGISTRY_SORT_OPTIONS,
  sortRegistryItems,
  type RegistrySort,
} from "./registry";
import { RegistryTable } from "./registry-table";
import { useRegistryList } from "./use-registry";
import styles from "./registry.module.css";

export function RegistryListScreen({
  orgSlug,
  projectId,
}: {
  readonly orgSlug: string;
  readonly projectId: ProjectId;
}) {
  const [sort, setSort] = useState<RegistrySort>("newest");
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

  const items = sortRegistryItems(
    data.pages.flatMap((page) => page.items),
    sort,
  );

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
          <div className={styles.toolbar}>
            <label htmlFor="registry-sort">Sort by</label>
            <select
              id="registry-sort"
              className={styles.select}
              value={sort}
              onChange={(e) => setSort(e.target.value as RegistrySort)}
            >
              {REGISTRY_SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            {hasNextPage && <span className={styles.muted}>Sorting the loaded contracts</span>}
          </div>
          <RegistryTable orgSlug={orgSlug} projectId={projectId} items={items} />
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
