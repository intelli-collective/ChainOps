"use client";

import { useRef, useState } from "react";
import { Copy } from "lucide-react";
import { Button } from "#ui/button";
import styles from "./display.module.css";

export function CopyButton({ value, label }: { value: string; label: string }) {
  const writing = useRef(false);
  const [feedback, setFeedback] = useState<{ value: string; message: string }>();

  async function copy() {
    if (writing.current) return;
    writing.current = true;
    setFeedback({ value, message: "Copying…" });
    try {
      if (!window.isSecureContext || !navigator.clipboard?.writeText) {
        setFeedback({ value, message: "Clipboard unavailable" });
        return;
      }
      await navigator.clipboard.writeText(value);
      setFeedback({ value, message: "Copied" });
    } catch {
      setFeedback({ value, message: "Could not copy" });
    } finally {
      writing.current = false;
    }
  }

  const message = feedback?.value === value ? feedback.message : undefined;

  return (
    <span className={styles.copy}>
      <Button
        variant="secondary"
        className={styles.copyButton}
        aria-label={label}
        aria-disabled={message === "Copying…" || undefined}
        onClick={() => void copy()}
      >
        <Copy size={17} aria-hidden="true" />
      </Button>
      <span className={styles.copyMessage} role="status">
        {message}
      </span>
    </span>
  );
}
