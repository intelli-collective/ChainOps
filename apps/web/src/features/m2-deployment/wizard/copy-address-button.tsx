"use client";

import { useRef, useState } from "react";
import { Copy } from "lucide-react";
import { useToast } from "#ui/toast";
import styles from "./deploy-wizard.module.css";

export function CopyAddressButton({ value }: { readonly value: string }) {
  const { notify } = useToast();
  const copying = useRef(false);
  const [error, setError] = useState<string | null>(null);

  async function copy() {
    if (copying.current) return;
    copying.current = true;
    setError(null);
    try {
      if (!window.isSecureContext || !navigator.clipboard?.writeText) {
        setError("Clipboard is unavailable.");
        return;
      }
      await navigator.clipboard.writeText(value);
      notify({
        severity: "success",
        title: "Address copied",
        message: "The deployer address is ready to paste into your wallet.",
      });
    } catch {
      setError("Could not copy address.");
    } finally {
      copying.current = false;
    }
  }

  return (
    <span className={styles.copyWrap}>
      <button
        type="button"
        className={styles.secondaryButton}
        aria-label="Copy deployer address"
        onClick={() => void copy()}
      >
        <Copy size={14} aria-hidden="true" />
        Copy address
      </button>
      {error && (
        <span className={styles.fieldError} role="status">
          {error}
        </span>
      )}
    </span>
  );
}
