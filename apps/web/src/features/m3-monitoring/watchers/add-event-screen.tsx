"use client";
import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { links, type ProjectId, type WatcherId } from "@chainops/contracts";
import { api } from "#api/client";
import { Button } from "#ui/button";
import { TextInput } from "#ui/fields";
import { mapProblemFields } from "../../../components/forms/problem-fields";
import { useWatcher } from "./use-watchers";
import { addEventFields, shortAddress } from "./watchers";
import styles from "./watchers.module.css";

export function AddEventScreen({
  orgSlug,
  projectId,
  watcherId,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
  readonly watcherId: string;
}) {
  const router = useRouter();
  const query = useWatcher(orgSlug, projectId, watcherId);
  const row = query.data;
  const back = links.watcher(orgSlug, projectId as ProjectId, watcherId as WatcherId);
  const [eventSignature, setEventSignature] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [errors, setErrors] = useState<ReadonlyMap<string, readonly string[]>>(new Map());
  const submitting = useRef(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setFeedback("");
    setErrors(new Map());
    try {
      const { data, error } = await api.POST(
        "/api/v1/projects/{projectId}/watchers/{watcherId}/subscriptions",
        {
          params: {
            path: { projectId, watcherId },
            header: { "Idempotency-Key": crypto.randomUUID() },
          },
          body: { eventSignature },
        },
      );
      if (data) {
        router.push(back);
        router.refresh();
        return;
      }
      const result = mapProblemFields(error, addEventFields);
      if (result.kind === "validation") {
        setErrors(result.fields);
        setFeedback(result.summary.join(" ") || "Check the highlighted fields.");
      } else setFeedback("This event could not be added. Check your access and try again.");
    } catch {
      setFeedback("This event could not be added. Check your connection and retry.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  return (
    <section className={styles.screen}>
      <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
        <Link href={back}>← Watcher</Link>
      </nav>
      <h1>Add event subscription</h1>
      <p className={styles.intro}>
        Subscribe this watcher to another event already defined in the contract&apos;s ABI.
      </p>
      {query.isPending ? (
        <p role="status">Loading watcher…</p>
      ) : (
        row && (
          <form
            onSubmit={(event) => {
              void submit(event);
            }}
            noValidate
          >
            <fieldset className={styles.contract} disabled={busy}>
              <div>
                <strong>Contract</strong>
                <p className={styles.intro}>
                  {row.contractName ?? "Contract"} ·{" "}
                  <code title={row.contractAddress}>{shortAddress(row.contractAddress)}</code>
                </p>
              </div>
              <TextInput
                label="Event"
                required
                value={eventSignature}
                onChange={(event) => setEventSignature(event.target.value)}
                placeholder="TimeoutExtended(uint256)"
                description="The exact event signature from this contract's ABI, e.g. Transfer(address,address,uint256)."
                errors={errors.get("eventSignature")}
              />
              {feedback && (
                <p role="alert" className={styles.feedback}>
                  {feedback}
                </p>
              )}
              <div className={styles.settingsActions}>
                <Link className={styles.back} href={back}>
                  Cancel
                </Link>
                <Button type="submit" disabled={busy || !eventSignature.trim()}>
                  {busy ? "Adding…" : "Add event"}
                </Button>
              </div>
            </fieldset>
          </form>
        )
      )}
    </section>
  );
}
