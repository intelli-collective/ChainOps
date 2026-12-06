import type { ReactNode } from "react";
import { CopyButton } from "#ui/copy-button";
import styles from "./display.module.css";

type DetailItem = { id: string; label: string; value: ReactNode; copyValue?: string };

export function KeyValuePanel({ title, items }: { title: string; items: readonly DetailItem[] }) {
  return (
    <section className={styles.panel}>
      <h2>{title}</h2>
      <dl className={styles.details}>
        {items.map(({ id, label, value, copyValue }) => (
          <div key={id}>
            <dt>{label}</dt>
            <dd>
              {value ?? (
                <>
                  <span aria-hidden="true">—</span>
                  <span className={styles.visuallyHidden}>Not available</span>
                </>
              )}
              {copyValue !== undefined && <CopyButton value={copyValue} label={`Copy ${label}`} />}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
