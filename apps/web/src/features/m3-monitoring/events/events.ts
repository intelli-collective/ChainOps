import { toCsvCell } from "@chainops/contracts";
export interface EventRow {
  id: string;
  watcherId: string;
  registryEntryId: string;
  contractName: string;
  contractAddress: string;
  chainId: string;
  eventName: string | null;
  eventSignature: string | null;
  txHash: string;
  blockNumber: string;
  blockHash: string;
  logIndex: string;
  transactionIndex: string;
  blockTime: string;
  isInvalidated: boolean;
  invalidatedAt: string | null;
}
export interface EventsPage {
  items: EventRow[];
  nextCursor: string | null;
}
export interface EventDetail extends EventRow {
  rawLog: Record<string, unknown>;
  decodedParameters: Record<string, unknown> | null;
  abi: unknown[];
  runId: string;
  runNumber: number;
  commitSha: string;
  previousId: string | null;
  nextId: string | null;
}
export function filterEvents(
  items: readonly EventRow[],
  search: string,
  contract: string,
  event: string,
  from: string,
  to: string,
) {
  const query = search.trim().toLowerCase();
  return items.filter(
    (row) =>
      (!query ||
        `${row.eventName ?? ""} ${row.txHash} ${row.contractName}`.toLowerCase().includes(query)) &&
      (!contract || row.watcherId === contract) &&
      (!event || row.eventSignature === event) &&
      (!from || new Date(row.blockTime).getTime() >= Date.parse(`${from}Z`)) &&
      (!to || new Date(row.blockTime).getTime() <= Date.parse(`${to}Z`)),
  );
}
export const shortHash = (value: string) =>
  value.length > 16 ? `${value.slice(0, 8)}…${value.slice(-6)}` : value;
export const utcTime = (value: string) =>
  new Date(value).toISOString().replace("T", " ").replace(".000Z", " UTC");

const EVENTS_CSV_HEADER = [
  "Time (UTC)",
  "Event",
  "Event Signature",
  "Contract",
  "Contract Address",
  "Chain ID",
  "Transaction Hash",
  "Block Number",
  "Block Hash",
  "Log Index",
  "Transaction Index",
  "Invalidated",
] as const;

/** CSV of the given rows (ADR-021 rule 5.1): every cell escaped with the shared `toCsvCell()`. */
export function eventsToCsv(rows: readonly EventRow[]): string {
  const lines = [
    EVENTS_CSV_HEADER,
    ...rows.map((row) => [
      utcTime(row.blockTime),
      row.eventName ?? "Undecoded",
      row.eventSignature ?? "",
      row.contractName,
      row.contractAddress,
      row.chainId,
      row.txHash,
      row.blockNumber,
      row.blockHash,
      row.logIndex,
      row.transactionIndex,
      row.isInvalidated ? "true" : "false",
    ]),
  ];
  return lines.map((line) => line.map(toCsvCell).join(",")).join("\r\n");
}
