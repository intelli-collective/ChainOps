"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchSelfApproval, fetchSelfApprovalAccess, saveSelfApproval } from "./governance-api";

// Keys carry the resource they read; no cache is shared across accounts (lib/api README).
export const governanceKeys = {
  selfApproval: (projectId: string) => ["m5", "governance", projectId, "self-approval"] as const,
  access: (slug: string, projectId: string) =>
    ["m5", "governance", slug, projectId, "self-approval-access"] as const,
};

export function useSelfApproval(projectId: string) {
  return useQuery({
    queryKey: governanceKeys.selfApproval(projectId),
    queryFn: ({ signal }) => fetchSelfApproval(projectId, signal),
  });
}

export function useSelfApprovalAccess(slug: string, projectId: string) {
  return useQuery({
    queryKey: governanceKeys.access(slug, projectId),
    queryFn: ({ signal }) => fetchSelfApprovalAccess(slug, projectId, signal),
  });
}

export function useSaveSelfApproval(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (allow: boolean) => saveSelfApproval(projectId, allow),
    // The server's answer is the truth: the switch shows it after a refresh too.
    onSuccess: (allow) => client.setQueryData(governanceKeys.selfApproval(projectId), allow),
  });
}
