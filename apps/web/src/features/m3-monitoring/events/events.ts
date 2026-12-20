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
