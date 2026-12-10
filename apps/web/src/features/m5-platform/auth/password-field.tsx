"use client";

import { useState, type ComponentPropsWithoutRef } from "react";
import { TextInput } from "#ui/fields";
import styles from "./auth.module.css";

type Props = Omit<ComponentPropsWithoutRef<typeof TextInput>, "type">;

/** Password input with the show/hide toggle from the Figma "password visible" frames. */
export function PasswordField(props: Props) {
  const [visible, setVisible] = useState(false);
  return (
    <div className={styles.passwordWrap}>
      <TextInput {...props} type={visible ? "text" : "password"} />
      <button
        type="button"
        className={styles.reveal}
        aria-pressed={visible}
        onClick={() => setVisible((value) => !value)}
      >
        {visible ? "Hide" : "Show"}
        <span className={styles.srOnly}> password</span>
      </button>
    </div>
  );
}
