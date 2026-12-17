"use client";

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
  formatUtcTimestamp,
  networkLabel,
  shortHex,
  watcherLabel,
} from "./registry";
import { useRegistryEntry } from "./use-registry";
import styles from "./registry.module.css";

type Tab = "overview" | "abi";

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
        <button
          type="button"
          role="tab"
          aria-selected={tab === "overview"}
          className={styles.tab}
          onClick={() => setTab("overview")}
        >
          Overview
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "abi"}
          className={styles.tab}
          onClick={() => setTab("abi")}
        >
          ABI
        </button>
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
                <dd>{formatUtcTimestamp(data.confirmedAt)}</dd>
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
