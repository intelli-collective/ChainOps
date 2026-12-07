"use client";

import { useId, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "#ui/button";
import { Dialog } from "#ui/dialog";
import { FieldError, TextInput } from "#ui/fields";
import styles from "./dialog.module.css";

type ConfirmationProps = {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly description?: string;
  readonly children?: ReactNode;
  readonly phrase: string;
  readonly confirmLabel: string;
  readonly cancelLabel?: string;
  readonly onConfirm: () => void | Promise<void>;
};

export function TypedConfirmDialog({ open, ...props }: ConfirmationProps) {
  return open ? <ConfirmationSession {...props} /> : null;
}

function ConfirmationSession({
  title,
  description,
  children,
  phrase,
  confirmLabel,
  cancelLabel = "Cancel",
  onOpenChange,
  onConfirm,
}: Omit<ConfirmationProps, "open">) {
  const formId = useId();
  const field = useRef<HTMLInputElement>(null);
  const inFlight = useRef(false);
  const mounted = useRef(false);
  const [value, setValue] = useState("");
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const matches = phrase.trim().length > 0 && value === phrase;

  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || !matches || field.current?.value !== phrase) return;
    inFlight.current = true;
    setPending(true);
    setFailed(false);
    try {
      await onConfirm();
    } catch {
      if (mounted.current) setFailed(true);
      return;
    } finally {
      inFlight.current = false;
      if (mounted.current) setPending(false);
    }
    if (mounted.current) onOpenChange(false);
  }

  function dismiss() {
    if (!inFlight.current) onOpenChange(false);
  }

  return (
    <Dialog
      open
      title={title}
      description={description}
      onOpenChange={dismiss}
      dismissible={!pending}
      initialFocus={field}
      footer={
        <>
          <Button variant="secondary" disabled={pending} onClick={dismiss}>
            {cancelLabel}
          </Button>
          <Button type="submit" form={formId} variant="caution" disabled={!matches || pending}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
      <form id={formId} onSubmit={(event) => void submit(event)}>
        <TextInput
          ref={field}
          className={styles.phraseInput}
          label={`Type ${phrase} to confirm`}
          value={value}
          required
          readOnly={pending}
          autoComplete="off"
          onChange={(event) => setValue(event.currentTarget.value)}
        />
      </form>
      <span role="status" className={styles.pendingStatus}>
        {pending ? "Confirmation in progress." : ""}
      </span>
      {failed && (
        <div role="alert">
          <FieldError messages={["Confirmation failed. Try again."]} />
        </div>
      )}
    </Dialog>
  );
}
