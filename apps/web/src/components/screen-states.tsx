import type { ReactNode } from "react";
import { CircleAlert, Lock } from "lucide-react";
import styles from "./display.module.css";

type StateProps = { title: string; message?: string; action?: ReactNode };

export function Loading({ message = "Loading…" }: { message?: string }) {
  return (
    <p className={styles.loading} role="status">
      {message}
    </p>
  );
}

export function Empty({ title, message, action, graphic }: StateProps & { graphic?: ReactNode }) {
  return (
    <section className={styles.empty}>
      {graphic && <div aria-hidden="true">{graphic}</div>}
      <h2>{title}</h2>
      {message && <p>{message}</p>}
      {action}
    </section>
  );
}

export function ErrorPanel({
  title,
  message,
  action,
  correlationId,
}: StateProps & { correlationId?: string }) {
  return (
    <section className={styles.panel}>
      <h2 className={styles.errorHeading}>
        <CircleAlert size={18} aria-hidden="true" />
        {title}
      </h2>
      {message && <p>{message}</p>}
      {correlationId && (
        <p>
          Reference <code>{correlationId}</code>
        </p>
      )}
      {action}
    </section>
  );
}

export function Denied({ title, message, action }: StateProps) {
  return (
    <section className={styles.panel}>
      <h2 className={styles.panelHeading}>
        <Lock size={18} aria-hidden="true" />
        {title}
      </h2>
      {message && <p>{message}</p>}
      {action}
    </section>
  );
}
