"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { links, type ProjectId } from "@chainops/contracts";
import { api } from "#api/client";
import { Button } from "#ui/button";
import { Select } from "#ui/fields";
import { toErrorDisplay, type ProblemDetails } from "#api/error-display";
import { networkLabel, shortAddress, watcherMessages, type WatcherTarget } from "./watchers";
import styles from "./watchers.module.css";

export function CreateWatcherScreen({
  orgSlug,
  projectId,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
}) {
  const router = useRouter();
  const [targets, setTargets] = useState<readonly WatcherTarget[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [registryEntryId, setRegistryEntryId] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [feedback, setFeedback] = useState("");
  const target = targets.find((item) => item.registryEntryId === registryEntryId);
  const watchersHref = links.watchers(orgSlug, projectId as ProjectId);

  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    setLoadError(false);
    void api
      .GET("/api/v1/projects/{projectId}/watchers/targets", {
        signal: abort.signal,
        params: { path: { projectId } },
      })
      .then(({ data }) => {
        if (abort.signal.aborted) return;
        if (data) setTargets(data.items);
        else setLoadError(true);
      })
      .catch(() => {
        if (!abort.signal.aborted) setLoadError(true);
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [projectId, refresh]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !registryEntryId) return;
    submitting.current = true;
    setBusy(true);
    setFeedback("");
    try {
      const { data, error } = await api.POST("/api/v1/projects/{projectId}/watchers", {
        params: { path: { projectId } },
        body: { registryEntryId },
      });
      if (data) {
        router.push(watchersHref);
        router.refresh();
        return;
      }
      const problem = error as ProblemDetails | undefined;
      setFeedback(
        problem
          ? toErrorDisplay(problem, [watcherMessages]).message
          : "This contract could not be added. Try again.",
      );
    } catch {
      setFeedback("This contract could not be added. Check your connection and retry.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <section className={styles.screen} aria-labelledby="add-watcher-title">
      <div className={styles.breadcrumbs}>
        <Link href={watchersHref} aria-label="Back to monitoring">
          <img src="/figma/m3-watchers/back.svg" width={30} height={30} alt="" />
        </Link>
        <span>Operate</span>
        <span aria-hidden="true">›</span>
        <Link href={links.monitoring(orgSlug, projectId as ProjectId)}>Monitoring</Link>
      </div>
      <h1 id="add-watcher-title">Add Monitored Contract</h1>
      <p className={styles.intro}>Choose an existing registry contract to monitor.</p>
      <form
        className={styles.addCard}
        onSubmit={(event) => {
          void submit(event);
        }}
        noValidate
      >
        <div className={styles.addCardHeading}>
          <img src="/figma/m3-watchers/setup-step-icon.svg" width={22} height={22} alt="" />
          <h2>Select a registered contract</h2>
        </div>
        <p className={styles.addGuidance}>
          Choose the registry contract and network that this watcher should monitor.
        </p>
        {feedback && (
          <p role="alert" className={styles.actionError}>
            {feedback}
          </p>
        )}
        {loading && <p role="status">Loading registered contracts…</p>}
        {loadError && (
          <div role="alert" className={styles.actionError}>
            <p>Registered contracts could not be loaded.</p>
            <Button type="button" onClick={() => setRefresh((value) => value + 1)}>
              Retry
            </Button>
          </div>
        )}
        {!loading && !loadError && !targets.length && (
          <p role="status">No active Registry contracts are available to watch.</p>
        )}
        <Select
          label="Registered contract"
          required
          disabled={loading || loadError || busy}
          value={registryEntryId}
          onChange={(event) => setRegistryEntryId(event.target.value)}
        >
          <option value="">Choose a contract</option>
          {targets.map((item) => (
            <option key={item.registryEntryId} value={item.registryEntryId}>
              {item.contractName} · {shortAddress(item.contractAddress)}
            </option>
          ))}
        </Select>
        <Select label="Network" value={target ? networkLabel[target.network] : ""} disabled>
          <option value={target ? networkLabel[target.network] : ""}>
            {target ? networkLabel[target.network] : "Choose a contract first"}
          </option>
        </Select>
        <div className={styles.addActions}>
          <Link className={styles.secondaryLink} href={watchersHref}>
            Cancel
          </Link>
          <Button type="submit" disabled={busy || !target}>
            {busy ? "Adding…" : "Add contract →"}
          </Button>
        </div>
      </form>
    </section>
  );
}
