"use client";

import { useState, type ComponentPropsWithoutRef } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { TextInput } from "#ui/fields";
import styles from "./auth.module.css";

type Props = Omit<ComponentPropsWithoutRef<typeof TextInput>, "type">;

/** Password input with a lock icon and an icon button that shows or hides the password. */
export function PasswordField(props: Props) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className={styles.iconField}>
      <Lock className={styles.leadIcon} size={20} aria-hidden="true" />
      <TextInput {...props} type={visible ? "text" : "password"} />
      <button
        type="button"
        className={styles.reveal}
        aria-pressed={visible}
        aria-label={visible ? "Hide password" : "Show password"}
        onClick={() => setVisible((value) => !value)}
      >
        <Icon size={20} aria-hidden="true" />
      </button>
    </div>
  );
}
