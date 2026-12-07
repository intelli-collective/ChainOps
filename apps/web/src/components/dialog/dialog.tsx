"use client";

import {
  useId,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import X from "lucide-react/icons/x";
import { Button } from "#ui/button";
import styles from "./dialog.module.css";

type DialogProps = {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly description?: string;
  readonly children?: ReactNode;
  readonly footer?: ReactNode;
  readonly dismissible?: boolean;
  readonly initialFocus?: RefObject<HTMLElement | null>;
};

const focusable =
  "button, input, select, textarea, a[href], summary, [tabindex], [contenteditable]";

function containTab(event: KeyboardEvent<HTMLDialogElement>, fallback: HTMLElement | null) {
  if (event.key !== "Tab" || event.defaultPrevented) return;
  const dialog = event.currentTarget;
  const controls = [...dialog.querySelectorAll<HTMLElement>(focusable)]
    .filter(
      (node) =>
        node.tabIndex >= 0 &&
        !node.matches(":disabled") &&
        !node.closest("[inert]") &&
        node.getClientRects().length > 0 &&
        getComputedStyle(node).visibility === "visible",
    )
    .sort((a, b) => (a.tabIndex || Infinity) - (b.tabIndex || Infinity));
  const tabbable = controls.filter((node) => {
    if (!(node instanceof HTMLInputElement) || node.type !== "radio" || !node.name) return true;
    const group = controls.filter(
      (other) =>
        other instanceof HTMLInputElement &&
        other.type === "radio" &&
        other.name === node.name &&
        other.form === node.form,
    );
    return (group.find((other) => (other as HTMLInputElement).checked) ?? group[0]) === node;
  });
  const first = tabbable[0];
  const last = tabbable.at(-1);
  const active = dialog.ownerDocument.activeElement;
  const edge = event.shiftKey ? first : last;
  if (!first || active === edge || !tabbable.some((node) => node === active)) {
    event.preventDefault();
    (event.shiftKey ? (last ?? fallback) : (first ?? fallback))?.focus();
  }
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  initialFocus,
  dismissible = true,
}: DialogProps) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    const node = dialog.current;
    if (!open || !node) return;
    const opener = node.ownerDocument.activeElement;
    node.showModal();
    const target = initialFocus?.current;
    if (target && node.contains(target)) target.focus({ preventScroll: true });
    if (
      !node.contains(node.ownerDocument.activeElement) ||
      node === node.ownerDocument.activeElement
    )
      heading.current?.focus({ preventScroll: true });

    return () => {
      if (node.open) node.close();
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    };
  }, [open, initialFocus]);

  useLayoutEffect(() => {
    const node = dialog.current;
    if (node?.open && !node.contains(node.ownerDocument.activeElement))
      heading.current?.focus({ preventScroll: true });
  });

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={id}
      aria-describedby={description ? `${id}-description` : undefined}
      onKeyDown={(event) => containTab(event, heading.current)}
      onCancel={(event) => {
        event.preventDefault();
        if (dismissible) onOpenChange(false);
      }}
      onClose={(event) => {
        if (open && !event.currentTarget.open) onOpenChange(false);
      }}
    >
      <div className={styles.content}>
        <header className={styles.header}>
          <h2 ref={heading} id={id} tabIndex={-1}>
            {title}
          </h2>
          <Button
            variant="secondary"
            aria-label="Close dialog"
            className={styles.close}
            disabled={!dismissible}
            onClick={() => onOpenChange(false)}
          >
            <X size={20} aria-hidden="true" />
          </Button>
        </header>
        {description && (
          <p className={styles.description} id={`${id}-description`}>
            {description}
          </p>
        )}
        {children}
        {footer && <footer className={styles.actions}>{footer}</footer>}
      </div>
    </dialog>
  );
}
