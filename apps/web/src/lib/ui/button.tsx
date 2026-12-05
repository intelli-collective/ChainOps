import type { ComponentPropsWithoutRef } from "react";
import styles from "./button.module.css";

export type ButtonProps = ComponentPropsWithoutRef<"button"> & {
  variant?: "primary" | "secondary" | "caution";
};

/** Native semantics; callers supply visible text or an accessible name. */
export function Button({ variant = "primary", type = "button", className, ...props }: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={[styles.button, styles[variant], className].filter(Boolean).join(" ")}
    />
  );
}
