import styles from "./error.module.css";

/** Shown while a route's server content loads. */
export default function Loading() {
  return (
    <main className={styles["page"]} aria-busy="true">
      <p role="status">Loading…</p>
    </main>
  );
}
