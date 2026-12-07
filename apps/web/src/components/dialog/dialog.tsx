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

function showDialog(
  node: HTMLDialogElement,
  target: HTMLElement | null | undefined,
  fallback: HTMLElement | null,
) {
  node.showModal();
  const preferred = target ?? node.querySelector<HTMLElement>("[data-dialog-close]:enabled");
  if (preferred && node.contains(preferred)) preferred.focus({ preventScroll: true });
  const active = node.ownerDocument.activeElement;
  if (!node.contains(active) || active === node) fallback?.focus({ preventScroll: true });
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
    showDialog(node, initialFocus?.current, heading.current);

    return () => {
      if (node.open) node.close();
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    };
  }, [open, initialFocus]);

  useLayoutEffect(() => {
    const node = dialog.current;
    const active = node?.ownerDocument.activeElement;
    if (node?.open && (!node.contains(active ?? null) || active?.matches(":disabled")))
      heading.current?.focus({ preventScroll: true });
  });

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={id}
      aria-describedby={description ? `${id}-description` : undefined}
      closedby={dismissible ? "closerequest" : "none"}
      onKeyDown={(event) => {
        if (!dismissible && event.key === "Escape") event.preventDefault();
        containTab(event, heading.current);
      }}
      onCancel={(event) => {
        event.preventDefault();
        if (dismissible) onOpenChange(false);
      }}
      onClose={(event) => {
        const node = event.currentTarget;
        if (!open || node.open) return;

        // A native close can bypass cancel. Restore the current controlled state before
        // requesting a close, since the parent may defer or refuse the request.
        showDialog(node, initialFocus?.current, heading.current);
        if (dismissible) onOpenChange(false);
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
            data-dialog-close=""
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
