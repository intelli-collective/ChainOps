"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import CheckCircle2 from "lucide-react/icons/circle-check";
import CircleAlert from "lucide-react/icons/circle-alert";
import Info from "lucide-react/icons/info";
import TriangleAlert from "lucide-react/icons/triangle-alert";
import X from "lucide-react/icons/x";
import { Button } from "#ui/button";
import styles from "./toast.module.css";

const icons = { success: CheckCircle2, error: CircleAlert, warning: TriangleAlert, info: Info };
export type ToastSeverity = keyof typeof icons;

type ToastMessage = {
  readonly severity: ToastSeverity;
  readonly message: string;
  readonly title?: string;
};

type Toast = ToastMessage & { readonly id: number };
type ToastActions = {
  readonly notify: (message: ToastMessage) => number;
  readonly dismiss: (id: number) => void;
};

const Context = createContext<ToastActions | null>(null);
const displayLimit = 3;

export function useToast() {
  const actions = useContext(Context);
  if (!actions) throw new Error("useToast requires a ToastProvider");
  return actions;
}

export function ToastProvider({ children }: { readonly children: ReactNode }) {
  const nextId = useRef(0);
  const viewport = useRef<HTMLOListElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = useCallback((id: number) => {
    const item = viewport.current?.querySelector(`[data-toast-id="${id}"]`);
    if (item?.contains(item.ownerDocument.activeElement)) {
      const adjacent =
        item.nextElementSibling?.querySelector<HTMLButtonElement>("[data-toast-dismiss]") ??
        item.previousElementSibling?.querySelector<HTMLButtonElement>("[data-toast-dismiss]");
      const target = adjacent ?? returnFocus.current;
      if (target?.isConnected) target.focus();
    }
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);
  const notify = useCallback((message: ToastMessage) => {
    const id = ++nextId.current;
    setToasts((current) => [...current, { ...message, id }]);
    return id;
  }, []);
  const actions = useMemo(() => ({ notify, dismiss }), [notify, dismiss]);
  const visible = toasts.slice(0, displayLimit);

  return (
    <Context.Provider value={actions}>
      {children}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="false"
        aria-relevant="additions"
        className={styles.announcements}
      >
        {visible.map((toast) => (
          <p key={toast.id}>
            {toast.severity}. {toast.title ? `${toast.title}. ` : ""}
            {toast.message}
          </p>
        ))}
      </div>
      {visible.length > 0 && (
        <ol
          ref={viewport}
          className={styles.viewport}
          aria-label="Feedback"
          onFocus={(event) => {
            const previous = event.relatedTarget;
            if (!event.currentTarget.contains(previous)) {
              returnFocus.current = previous instanceof HTMLElement ? previous : null;
            }
          }}
        >
          {visible.map((toast) => (
            <ToastItem key={toast.id} toast={toast} dismiss={dismiss} />
          ))}
        </ol>
      )}
    </Context.Provider>
  );
}

function ToastItem({ toast, dismiss }: { toast: Toast; dismiss: ToastActions["dismiss"] }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const remaining = useRef(6000);
  const transient = toast.severity === "success" || toast.severity === "info";

  useEffect(() => {
    if (!transient || hovered || focused) return;
    const started = performance.now();
    const timer = window.setTimeout(() => dismiss(toast.id), remaining.current);
    return () => {
      window.clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (performance.now() - started));
    };
  }, [dismiss, focused, hovered, toast.id, transient]);

  const Icon = icons[toast.severity];
  return (
    <li
      className={styles.toast}
      data-severity={toast.severity}
      data-toast-id={toast.id}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <Icon size={32} role="img" aria-label={toast.severity} />
      <div>
        {toast.title && <strong>{toast.title}</strong>}
        <p>{toast.message}</p>
      </div>
      <Button
        variant="secondary"
        className={styles.dismiss}
        data-toast-dismiss=""
        aria-label={`Dismiss ${toast.title ?? toast.severity + " notification"}`}
        onClick={() => dismiss(toast.id)}
      >
        <X size={16} aria-hidden="true" />
      </Button>
    </li>
  );
}
