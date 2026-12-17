"use client";

import type { ProjectId, RegistryEntryId } from "@chainops/contracts";
import { useEffect } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { fetchRegistryEntry, fetchRegistryPage } from "./registry-api";

export const registryKeys = {
  list: (projectId: ProjectId) => ["m2", "registry", projectId, "list"] as const,
  detail: (projectId: ProjectId, entryId: RegistryEntryId) =>
    ["m2", "registry", projectId, "detail", entryId] as const,
};

export function useRegistryList(projectId: ProjectId, enabled = true) {
  return useInfiniteQuery({
    enabled,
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

/** All entries of the project, paging until done. The versions tab filters them by family. */
export function useAllRegistryEntries(projectId: ProjectId, enabled: boolean) {
  const query = useRegistryList(projectId, enabled);
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = query;
  useEffect(() => {
    if (enabled && hasNextPage && !isFetchingNextPage && !isFetchNextPageError)
      void fetchNextPage();
  }, [enabled, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage]);
  return query;
}
