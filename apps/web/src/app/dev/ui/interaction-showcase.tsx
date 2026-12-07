"use client";

import { StrictMode, useRef, useState, type FormEvent } from "react";
import { address } from "@chainops/contracts";
import { Button } from "#ui/button";
import { Dialog } from "#ui/dialog";
import { Checkbox, FieldError, Select, Textarea, TextInput } from "#ui/fields";
import { ToastProvider, useToast, type ToastSeverity } from "#ui/toast";
import { TypedConfirmDialog } from "#ui/typed-confirm";
import { mapProblemFields } from "../../../components/forms/problem-fields";
import styles from "./ui-showcase.module.css";

const demoAddress = "0x1111111111111111111111111111111111111111";
const severities = ["success", "info", "warning", "error"] as const;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function InteractionShowcase() {
  return (
    <StrictMode>
      <ToastProvider>
        <InteractionExamples />
      </ToastProvider>
    </StrictMode>
  );
}

function InteractionExamples() {
  const [open, setOpen] = useState(false);
  const [extra, setExtra] = useState(false);
  const [dialogMounted, setDialogMounted] = useState(true);
  const [typed, setTyped] = useState(false);
  const [rejectConfirmation, setRejectConfirmation] = useState(false);
  const [calls, setCalls] = useState(0);
  const [locked, setLocked] = useState(false);
  const { notify } = useToast();

  function announce(severity: ToastSeverity) {
    notify({ severity, title: `Example ${severity}`, message: "Synthetic interaction feedback." });
  }

  async function confirm() {
    setCalls((value) => value + 1);
    await wait(900);
    if (rejectConfirmation) throw new Error("Synthetic confirmation rejection");
  }

  return (
    <section aria-labelledby="interaction-components" className={styles.interactionStack}>
      <h2 id="interaction-components">Interaction components</h2>
      <SampleForm />
      <div className={styles.row}>
        <Button
          onClick={() => {
            setDialogMounted(true);
            setLocked(false);
            setOpen(true);
          }}
        >
          Open form dialog
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setOpen(false);
            setDialogMounted(false);
            setTyped(false);
          }}
        >
          Remove modal example
        </Button>
        <Button variant="caution" onClick={() => setTyped(true)}>
          Open typed confirmation
        </Button>
        <Checkbox
          label="Reject confirmation"
          checked={rejectConfirmation}
          onChange={(event) => setRejectConfirmation(event.currentTarget.checked)}
        />
        <p>Confirmation calls: {calls}</p>
      </div>
      {dialogMounted && (
        <Dialog
          open={open}
          title="Example form dialog"
          description="Edit synthetic form content."
          onOpenChange={setOpen}
          dismissible={!locked}
          footer={
            <Button type="submit" form="demo-dialog-form" disabled={locked}>
              Done
            </Button>
          }
        >
          <form
            id="demo-dialog-form"
            onSubmit={(event) => {
              event.preventDefault();
              setOpen(false);
            }}
          >
            <TextInput label="Dialog field" disabled={locked} />
          </form>
          <Button disabled={locked} onClick={() => setExtra(!extra)}>
            Toggle extra control
          </Button>
          {extra && <Button disabled={locked}>Extra control</Button>}
          <Button disabled={locked} onClick={() => setLocked(true)}>
            Disable dialog controls
          </Button>
        </Dialog>
      )}
      <TypedConfirmDialog
        open={typed}
        onOpenChange={setTyped}
        title="Confirm the example"
        description="Type the displayed phrase to run a synthetic operation."
        phrase="CHAINOPS"
        confirmLabel="Confirm example"
        onConfirm={confirm}
      />
      <div className={styles.row}>
        {severities.map((severity) => (
          <Button key={severity} onClick={() => announce(severity)}>
            Show {severity}
          </Button>
        ))}
        <Button onClick={() => severities.forEach(announce)}>Show all notifications</Button>
      </div>
    </section>
  );
}

function SampleForm() {
  const submission = useRef(0);
  const [feedback, setFeedback] = useState<ReturnType<typeof mapProblemFields<"address">>>();
  const [clientErrors, setClientErrors] = useState<string[]>([]);
  const [result, setResult] = useState("");
  const server = feedback?.kind === "validation" ? feedback : undefined;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = ++submission.current;
    setFeedback(undefined);
    setClientErrors([]);
    setResult("");
    const data = new FormData(event.currentTarget);
    const parsed = address.safeParse(data.get("address"));
    if (!parsed.success) {
      setClientErrors(parsed.error.issues.map((issue) => issue.message));
      return;
    }
    const notes = data.get("notes");
    const include = data.has("include");
    const channels = data.getAll("channel").filter((value) => value === "web" || value === "email");
    const duplicate = parsed.data === address.parse(demoAddress);
    await wait(duplicate ? 450 : 100);
    if (submission.current !== id) return;

    if (!duplicate) {
      setResult(
        `Synthetic submission accepted. Channels: ${channels.join(", ") || "none"}. Include: ${include}. Notes: ${typeof notes === "string" && notes !== "" ? "provided" : "empty"}.`,
      );
      return;
    }

    const code = "PLATFORM_VALIDATION_FAILED";
    setFeedback(
      mapProblemFields(
        {
          type: "urn:chainops:problem:platform-validation-failed",
          status: 400,
          code,
          title: "Validation failed",
          detail: "Some fields need attention.",
          instance: "/api/v1/example",
          correlationId: "synthetic",
          errors: [
            {
              path: "address",
              code,
              message: "Server: This sample address is already registered.",
            },
            {
              path: "address",
              code,
              message:
                "Server: Choose a different sample address before submitting this synthetic entry.",
            },
            {
              path: "items.0.name",
              code,
              message: "Server: An item outside this example needs attention.",
            },
            { path: "", code, message: "Server: Review the synthetic submission." },
          ],
        },
        ["address"],
      ),
    );
  }

  return (
    <form
      className={styles.interactionStack}
      aria-label="Sample validation form"
      onSubmit={(event) => void submit(event)}
      onChange={() => {
        ++submission.current;
        setResult("");
      }}
    >
      <div className={styles.interactionColumns}>
        <div className={styles.narrowExample} data-testid="narrow-fields">
          <TextInput
            name="address"
            label="Sample address"
            description="Use a synthetic hexadecimal value to test validation."
            required
            defaultValue={demoAddress}
            errors={[...clientErrors, ...(server?.fields.get("address") ?? [])]}
            onChange={() => {
              setClientErrors([]);
              setFeedback(undefined);
            }}
          />
          <FieldError messages={server?.summary ?? []} />
        </div>
        <div className={styles.interactionStack}>
          <Select label="Severity" defaultValue="info" required>
            {severities.map((severity) => (
              <option key={severity}>{severity}</option>
            ))}
          </Select>
          <Textarea name="notes" label="Optional notes" />
          <TextInput label="Read-only sample" readOnly defaultValue="Existing synthetic value" />
          <TextInput label="Disabled sample" disabled defaultValue="Unavailable" />
          <Checkbox name="include" label="Include sample detail" />
          <Checkbox name="channel" value="web" label="Web channel" defaultChecked />
          <Checkbox name="channel" value="email" label="Email channel" />
        </div>
      </div>
      <div>
        <Button type="submit">Submit synthetic form</Button>
      </div>
      <p role="status">{result}</p>
    </form>
  );
}
