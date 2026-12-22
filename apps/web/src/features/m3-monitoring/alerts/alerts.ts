import type { operations } from "@chainops/api-client";
import type { ErrorMessageTable } from "#api/error-display";

type Ok<T extends keyof operations> = operations[T] extends {
  responses: { 200: { content: { "application/json": infer B } } };
}
  ? B
  : never;

export type AlertsPage = Ok<"AlertsController_list">;
export type AlertRow = AlertsPage["items"][number];
export type AlertState = AlertRow["state"];
export type AlertDetail = Ok<"AlertsController_get">;
export type AlertCommand = AlertDetail["allowedCommands"][number];
export const stateLabels: Record<AlertState, string> = {
  open: "Open",
  acknowledged: "Acknowledged",
  resolved: "Resolved",
};
export const utc = (value: string) =>
  `${new Date(value).toISOString().slice(0, 19).replace("T", " ")} UTC`;
/** Button label and icon per command; an Open alert's resolve reads "Resolve now" (Figma 6290:43323). */
export function commandAction(command: AlertCommand, state: AlertState) {
  if (command === "acknowledge") return { label: "Acknowledge alert", icon: "acknowledge" };
  if (command === "reopen") return { label: "Reopen alert", icon: "reopen" };
  return state === "open"
    ? { label: "Resolve now", icon: "resolve-now" }
    : { label: "Resolve alert", icon: "resolve" };
}
/** Next-step copy per state, from Figma 6290:43323 / 43357 / 43391. */
export const nextStep: Record<AlertState, { title: string; detail: string }> = {
  open: {
    title: "Incident requires attention",
    detail: "Acknowledge when investigation begins, or resolve if the issue is already addressed.",
  },
  acknowledged: {
    title: "Investigation in progress",
    detail:
      "The alert is acknowledged. Mark it resolved when the underlying issue has been addressed.",
  },
  resolved: {
    title: "Incident closed",
    detail:
      "The alert is resolved. Reopen it if the issue recurs or further investigation is required.",
  },
};
/** Messages from Error-Codes.md for the alert commands. */
export const alertMessages: ErrorMessageTable = {
  M3_ALERT_TRANSITION_NOT_ALLOWED: "This alert can't be changed that way.",
  M3_ALERT_STALE: "This alert was just updated. Reload to see the latest.",
};
