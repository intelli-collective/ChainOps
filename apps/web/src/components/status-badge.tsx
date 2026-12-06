import { Check, Circle, Clock, Info, X } from "lucide-react";
import { getStatusPresentation, type BadgeDomain, type BadgeStatus } from "#ui/status-badge-map";
import styles from "./display.module.css";

type StatusBadgeProps = BadgeStatus & { variant?: "inline" | "pill" | "outlined" };

const icons = { neutral: Circle, info: Info, success: Check, warning: Clock, error: X };

const absentLabels: Partial<Record<BadgeDomain, string>> = {
  approvalStatus: "No approval entry",
  registrySyncStatus: "Registry synchronization not applicable yet",
};

export function StatusBadge({ variant = "inline", ...status }: StatusBadgeProps) {
  if (status.value == null && status.domain !== "watcherState") {
    return (
      <span className={styles.missing}>
        <span aria-hidden="true">—</span>
        <span className={styles.visuallyHidden}>
          {absentLabels[status.domain] ?? "Not available"}
        </span>
      </span>
    );
  }

  const [label, tone] =
    status.value == null
      ? (["Not monitored", "neutral"] as const)
      : getStatusPresentation(status.domain, status.value);
  const text =
    status.domain === "approvalStatus" &&
    status.value === "approved" &&
    status.approvalSource === "system"
      ? "Auto-approved — Local only"
      : label;
  const Icon = icons[tone];

  return (
    <span className={styles.badge} data-tone={tone} data-variant={variant}>
      {variant === "inline" && <Icon size={12} aria-hidden="true" />}
      {text}
    </span>
  );
}
