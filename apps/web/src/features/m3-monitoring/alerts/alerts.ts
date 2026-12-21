export type AlertState = "open" | "acknowledged" | "resolved";
export type AlertRow = {
  id: string;
  ruleId: string;
  ruleVersion: number;
  registryEntryId: string;
  ruleName: string;
  contractName: string;
  contractAddress: string;
  eventSignature: string;
  severity: "critical" | "warning" | "info";
  state: AlertState;
  occurrences: string;
  firstTriggeredAt: string;
  lastTriggeredAt: string;
  createdAt: string;
};
export type AlertsPage = { items: AlertRow[]; nextCursor: string | null };
export type AlertDetail = AlertRow & {
  windows: { start: string; end: string; observedCount: string; invalidatedAt: string | null }[];
  windowsLimited: boolean;
};
export const stateLabels: Record<AlertState, string> = {
  open: "Open",
  acknowledged: "Acknowledged",
  resolved: "Resolved",
};
export const utc = (value: string) =>
  `${new Date(value).toISOString().slice(0, 19).replace("T", " ")} UTC`;
