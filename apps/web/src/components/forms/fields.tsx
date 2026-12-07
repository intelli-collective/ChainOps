import { useId, type ComponentPropsWithRef, type ReactNode } from "react";
import styles from "./fields.module.css";

type FieldContent = {
  readonly label: string;
  readonly description?: ReactNode;
  readonly errors?: readonly string[];
};

type Relationships = Pick<
  ComponentPropsWithRef<"input">,
  "id" | "required" | "aria-describedby" | "aria-invalid"
>;

type FieldProps = FieldContent &
  Relationships & {
    readonly children: (relationships: Relationships) => ReactNode;
    readonly check?: boolean;
  };

export function FieldError({ id, messages }: { id?: string; messages: readonly string[] }) {
  if (!messages.length) return null;
  return (
    <div className={styles.errors} id={id}>
      {messages.map((message, index) => (
        <p key={index}>{message}</p>
      ))}
    </div>
  );
}

function Field({
  label,
  description,
  errors = [],
  id,
  required,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  children,
  check,
}: FieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const descriptionId = description == null ? undefined : `${controlId}-description`;
  const errorId = errors.length ? `${controlId}-errors` : undefined;
  const ids = new Set([...(describedBy?.split(/\s+/) ?? []), descriptionId, errorId]);
  const control = children({
    id: controlId,
    required,
    "aria-describedby": [...ids].filter(Boolean).join(" ") || undefined,
    "aria-invalid": errors.length ? true : invalid,
  });

  return (
    <div className={styles.field}>
      <div className={check ? styles.checkRow : styles.controlGroup}>
        {check && control}
        <label className={styles.label} htmlFor={controlId}>
          {label}
          {required && <span aria-hidden="true"> *</span>}
        </label>
        {!check && control}
      </div>
      {descriptionId && (
        <div id={descriptionId} className={styles.description}>
          {description}
        </div>
      )}
      <FieldError id={errorId} messages={errors} />
    </div>
  );
}

type ControlProps<T extends "input" | "select" | "textarea"> = FieldContent &
  ComponentPropsWithRef<T>;

function splitFieldProps<T extends FieldContent & Relationships>({
  label,
  description,
  errors,
  id,
  required,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  ...native
}: T) {
  return {
    field: {
      label,
      description,
      errors,
      id,
      required,
      "aria-describedby": describedBy,
      "aria-invalid": invalid,
    },
    native,
  };
}

export function TextInput({ type = "text", className, ...props }: ControlProps<"input">) {
  const { field, native } = splitFieldProps(props);
  return (
    <Field {...field}>
      {(relationships) => (
        <input
          {...native}
          {...relationships}
          type={type}
          className={[styles.control, styles.input, className].filter(Boolean).join(" ")}
        />
      )}
    </Field>
  );
}

export function Textarea({ className, ...props }: ControlProps<"textarea">) {
  const { field, native } = splitFieldProps(props);
  return (
    <Field {...field}>
      {(relationships) => (
        <textarea
          {...native}
          {...relationships}
          className={[styles.control, styles.textarea, className].filter(Boolean).join(" ")}
        />
      )}
    </Field>
  );
}

export function Select({ className, ...props }: ControlProps<"select">) {
  const { field, native } = splitFieldProps(props);
  return (
    <Field {...field}>
      {(relationships) => (
        <select
          {...native}
          {...relationships}
          className={[styles.control, styles.select, className].filter(Boolean).join(" ")}
        />
      )}
    </Field>
  );
}

export function Checkbox({
  className,
  ...props
}: Omit<ControlProps<"input">, "type" | "readOnly">) {
  const { field, native } = splitFieldProps(props);
  return (
    <Field {...field} check>
      {(relationships) => (
        <input
          {...native}
          {...relationships}
          type="checkbox"
          className={[styles.checkbox, className].filter(Boolean).join(" ")}
        />
      )}
    </Field>
  );
}
