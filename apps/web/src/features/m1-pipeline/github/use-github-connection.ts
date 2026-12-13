"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchConnection } from "./github-api";

export const githubKeys = {
  connection: (orgId: string) => ["m1", "orgs", orgId, "github"] as const,
};

export function useGitHubConnection(orgId: string) {
  return useQuery({
    queryKey: githubKeys.connection(orgId),
    queryFn: ({ signal }) => fetchConnection(orgId, signal),
  });
}
