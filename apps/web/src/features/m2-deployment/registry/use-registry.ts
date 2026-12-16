"use client";

import type { ProjectId, RegistryEntryId } from "@chainops/contracts";
import { useQuery } from "@tanstack/react-query";
import { fetchRegistryEntry, fetchRegistryList } from "./registry-api";

export const registryKeys = {
  list: (projectId: ProjectId) => ["m2", "registry", projectId, "list"] as const,
  detail: (projectId: ProjectId, entryId: RegistryEntryId) =>
    ["m2", "registry", projectId, "detail", entryId] as const,
};

export function useRegistryList(projectId: ProjectId) {
  return useQuery({
    queryKey: registryKeys.list(projectId),
    queryFn: ({ signal }) => fetchRegistryList(projectId, signal),
  });
}

export function useRegistryEntry(projectId: ProjectId, entryId: RegistryEntryId) {
  return useQuery({
    queryKey: registryKeys.detail(projectId, entryId),
    queryFn: ({ signal }) => fetchRegistryEntry(projectId, entryId, signal),
  });
}
