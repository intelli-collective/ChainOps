"use client";

import type { ProjectId, RegistryEntryId } from "@chainops/contracts";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { fetchRegistryEntry, fetchRegistryPage } from "./registry-api";

export const registryKeys = {
  list: (projectId: ProjectId) => ["m2", "registry", projectId, "list"] as const,
  detail: (projectId: ProjectId, entryId: RegistryEntryId) =>
    ["m2", "registry", projectId, "detail", entryId] as const,
};

export function useRegistryList(projectId: ProjectId) {
  return useInfiniteQuery({
    queryKey: registryKeys.list(projectId),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => fetchRegistryPage(projectId, pageParam, signal),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}

export function useRegistryEntry(projectId: ProjectId, entryId: RegistryEntryId) {
  return useQuery({
    queryKey: registryKeys.detail(projectId, entryId),
    queryFn: ({ signal }) => fetchRegistryEntry(projectId, entryId, signal),
  });
}
