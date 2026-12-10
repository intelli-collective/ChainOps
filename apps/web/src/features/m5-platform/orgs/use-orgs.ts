"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createOrganization, fetchMyOrganizations, fetchOrgProjects } from "./orgs-api";

// Keys carry the resource they read; no cache is shared across accounts (lib/api README).
export const orgKeys = {
  mine: ["m5", "orgs", "mine"] as const,
  projects: (slug: string) => ["m5", "orgs", slug, "projects"] as const,
};

export function useMyOrganizations(enabled = true) {
  return useQuery({
    queryKey: orgKeys.mine,
    queryFn: ({ signal }) => fetchMyOrganizations(signal),
    enabled,
  });
}

export function useOrgProjects(slug: string | undefined) {
  return useQuery({
    queryKey: orgKeys.projects(slug ?? ""),
    queryFn: ({ signal }) => fetchOrgProjects(slug!, signal),
    enabled: slug !== undefined,
  });
}

export function useCreateOrganization() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: createOrganization,
    onSuccess: () => client.invalidateQueries({ queryKey: orgKeys.mine }),
  });
}
