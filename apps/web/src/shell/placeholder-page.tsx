import styles from "./shell.module.css";

/** Server-rendered stand-in; module tickets replace these thin pages with their own screens. */
export function PlaceholderPage({ title }: { readonly title: string }) {
  return (
    <section className={styles.placeholder}>
      <h1>{title}</h1>
      <p>This screen is not implemented yet.</p>
      <p>Application shell preview only. No business data or actions are available.</p>
    </section>
  );
}
