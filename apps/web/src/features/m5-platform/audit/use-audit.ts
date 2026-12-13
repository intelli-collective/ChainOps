"use client";

import { usePolling } from "#polling/use-polling";
import type { AuditPage } from "./audit";
import { fetchAuditPage } from "./audit-api";

export const auditKeys = {
  list: (projectId: string, cursor?: string) =>
    ["m5", "audit", projectId, "list", cursor ?? null] as const,
};

/** The log keeps polling while visible: new events can arrive at any time (it is append-only). */
export function useAuditLog(projectId: string, cursor: string | undefined) {
  return usePolling<AuditPage>({
    queryKey: auditKeys.list(projectId, cursor),
    queryFn: ({ signal }) => fetchAuditPage(projectId, cursor, signal),
    isTerminal: () => false,
  });
}
