import type { AlertState } from "@chainops/contracts";

/** The three member commands (ADR-023 r7.1). "Reopen" is a transition back to `open`, not a state. */
export type AlertCommand = "acknowledge" | "resolve" | "reopen";

const allowed: Record<AlertCommand, { from: readonly AlertState[]; to: AlertState }> = {
  acknowledge: { from: ["open"], to: "acknowledged" },
  resolve: { from: ["open", "acknowledged"], to: "resolved" },
  reopen: { from: ["resolved"], to: "open" },
};

/** Target state when `command` is allowed from `from`, otherwise null. */
export function alertTransition(from: AlertState, command: AlertCommand): AlertState | null {
  const rule = allowed[command];
  return rule.from.includes(from) ? rule.to : null;
}

/** Commands a member may offer for an alert in `state` (the UI hides the rest, ADR-027 r5). */
export function allowedAlertCommands(state: AlertState): AlertCommand[] {
  return (Object.keys(allowed) as AlertCommand[]).filter((c) => alertTransition(state, c));
}
