"use client";

import Link from "next/link";
import { Button } from "#ui/button";
import styles from "./error.module.css";

/** Shown when a page throws while rendering. `digest` is the server log id Next adds (no stack leaks). */
export default function ErrorScreen({
  error,
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}) {
  return (
    <main className={styles["page"]} role="alert">
      <h1>Something went wrong</h1>
      <p>ChainOps could not show this page. Try again, or go back to the home page.</p>
      {error.digest ? <p className={styles["id"]}>Reference: {error.digest}</p> : null}
      <Button variant="secondary" onClick={reset}>
        Try again
      </Button>
      <Link className={styles["link"]} href="/">
        Go to the home page
      </Link>
    </main>
  );
}
