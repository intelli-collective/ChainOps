"use client";
import { LocalTime } from "#ui/local-time";

import { useState } from "react";
import Link from "next/link";
import { type ProjectId, type RegistryEntryId, links } from "@chainops/contracts";
import { ArrowLeft } from "lucide-react";
import { ErrorDisplay, retryAfterSeconds, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { CopyButton } from "#ui/copy-button";
import { ErrorPanel, Loading } from "#ui/screen-states";
import { StatusBadge } from "#ui/status-badge";
import {
  REGISTRY_ERROR_MESSAGES,
  familyVersions,
  latestVersionId,
  networkLabel,
  shortHex,
  watcherLabel,
} from "./registry";
import { RegistryTable } from "./registry-table";
import { useAllRegistryEntries, useRegistryEntry } from "./use-registry";
import styles from "./registry.module.css";

type Tab = "overview" | "activity" | "abi" | "versions";

const TABS: ReadonlyArray<{ readonly id: Tab; readonly label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "activity", label: "Activity" },
  { id: "abi", label: "ABI" },
  { id: "versions", label: "Versions" },
];

export function RegistryEntryScreen({
  orgSlug,
  projectId,
  entryId,
}: {
  readonly orgSlug: string;
  readonly projectId: ProjectId;
  readonly entryId: RegistryEntryId;
}) {
  const [tab, setTab] = useState<Tab>("overview");
  const { data, error, isPending } = useRegistryEntry(projectId, entryId);
  const all = useAllRegistryEntries(projectId, tab === "versions");

  if (isPending) return <Loading message="Loading contract…" />;
  if (!data) {
    const failed = error instanceof ApiResponseError ? error : undefined;
    return (
      <section className={styles.root} aria-labelledby="entry-heading">
        <h1 id="entry-heading">Contract</h1>
        {failed?.problem ? (
          <ErrorDisplay
            problem={failed.problem as ProblemDetails}
            tables={[REGISTRY_ERROR_MESSAGES]}
            retryAfter={retryAfterSeconds(failed.response.headers.get("Retry-After"))}
          />
        ) : (
          <ErrorPanel title="Could not load contract" message="Try again shortly." />
        )}
      </section>
    );
  }

  const versionTitle = `${data.contractName} v${data.version}`;
  const versions = familyVersions(all.data?.pages.flatMap((page) => page.items) ?? [], data);
  const abiText = data.abi ? JSON.stringify(data.abi, null, 2) : null;

  return (
    <section className={styles.root} aria-labelledby="entry-heading">
      <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
        <Link
          href={links.registry(orgSlug, projectId)}
          className={styles.backChip}
          aria-label="Back to Contract Registry"
        >
          <ArrowLeft size={14} aria-hidden="true" />
        </Link>
        <Link href={links.registry(orgSlug, projectId)} className={styles.link}>
          Contracts
        </Link>
        <span aria-hidden="true">&gt;</span>
        <span>{data.contractName}</span>
      </nav>

      <header className={styles.header}>
        <h1 id="entry-heading">{tab === "abi" ? "Contract ABI" : versionTitle}</h1>
        <p className={styles.subtitle}>
          {tab === "abi"
            ? "Inspect the published ABI and linked build artifacts."
            : `${shortHex(data.address)} · ${networkLabel(data.network)}`}
        </p>
      </header>

      <div className={styles.releaseBanner}>
        <div>
          <div className={styles.eyebrow}>CONTRACT RELEASE</div>
          <div className={styles.bannerTitle}>
            {versionTitle}{" "}
            {data.linkedRelease?.commitSha && (
              <span className={styles.muted}>
                Revision {shortHex(data.linkedRelease.commitSha, 7, 0)}
              </span>
            )}
          </div>
        </div>
        <div className={styles.muted}>
          {data.linkedRelease ? `Run #${data.linkedRelease.runNumber} · ` : ""}
          {networkLabel(data.network)}
        </div>
      </div>

      <div className={styles.tabs} role="tablist" aria-label="Contract sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={styles.tab}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" ? (
        <div role="tabpanel" aria-label="Overview" className={styles.root}>
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2>{versionTitle}</h2>
                <span className={styles.muted}>
                  Deployed Solidity contract · {networkLabel(data.network)}
                </span>
              </div>
              <StatusBadge domain="registryStatus" value={data.status} />
            </div>

            <div className={styles.addressBox}>
              <div>
                <div className={styles.eyebrow}>CONTRACT ADDRESS</div>
                <div className={styles.addressValue}>{data.address}</div>
              </div>
              <CopyButton value={data.address} label="Copy contract address" />
            </div>

            <dl className={styles.metaGrid}>
              <div>
                <dt>Network</dt>
                <dd>{networkLabel(data.network)}</dd>
              </div>
              <div>
                <dt>Chain ID</dt>
                <dd className={styles.mono}>{data.chainId}</dd>
              </div>
              <div>
                <dt>Deployed</dt>
                <dd>{<LocalTime value={data.confirmedAt} />}</dd>
              </div>
              <div>
                <dt>Watcher</dt>
                <dd>{watcherLabel(data.watcher)}</dd>
              </div>
            </dl>
          </div>

          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h2>Deployment transaction</h2>
            </div>
            <dl className={styles.metaGrid}>
              <div>
                <dt>Transaction hash</dt>
                <dd className={styles.mono}>{data.txHash}</dd>
              </div>
              <div>
                <dt>Block number</dt>
                <dd className={styles.mono}>{data.deployBlockNumber}</dd>
              </div>
              <div>
                <dt>Compiler version</dt>
                <dd className={styles.mono}>{data.compilerVersion ?? "—"}</dd>
              </div>
            </dl>
          </div>
        </div>
      ) : tab === "activity" ? (
        <div role="tabpanel" aria-label="Activity" className={styles.card}>
          <div className={styles.cardHeader}>
            <h2>Contract activity</h2>
          </div>
          {/* ASSUMPTION: no contract-events read exists for M2 yet (LATER-M2-010, M3 read interface); until it does this tab shows an empty state. */}
          <p className={styles.muted}>No contract activity is available here yet.</p>
        </div>
      ) : tab === "versions" ? (
        <div role="tabpanel" aria-label="Versions" className={styles.root}>
          <h2>Version history</h2>
          {all.isPending ? (
            <Loading message="Loading versions…" />
          ) : all.isError && !all.data ? (
            <ErrorPanel title="Could not load versions" message="Try again shortly." />
          ) : (
            <>
              <RegistryTable
                orgSlug={orgSlug}
                projectId={projectId}
                items={versions}
                latestId={latestVersionId(versions)}
              />
              {all.isFetchNextPageError && (
                <p role="alert">Could not load every version. The list may be incomplete.</p>
              )}
            </>
          )}
        </div>
      ) : (
        <div role="tabpanel" aria-label="ABI" className={styles.card}>
          <div className={styles.cardHeader}>
            <h2>{data.contractName}.json · ABI</h2>
            {abiText !== null && <CopyButton value={abiText} label="Copy contract ABI" />}
          </div>
          {abiText !== null ? (
            <pre className={styles.abiPre}>{abiText}</pre>
          ) : (
            <p className={styles.muted}>ABI is unavailable for this contract.</p>
          )}
          <Link className={styles.link} href={links.artifacts(orgSlug, projectId)}>
            Open complete build artifacts -&gt;
          </Link>
        </div>
      )}
    </section>
  );
}
