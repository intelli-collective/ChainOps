"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchManageAccess, fetchTeam, removeProjectMember, setProjectRole } from "./team-api";

// Keys carry the resource they read; no cache is shared across accounts (lib/api README).
export const teamKeys = {
  members: (projectId: string) => ["m5", "team", projectId, "members"] as const,
  access: (slug: string, projectId: string) => ["m5", "team", slug, projectId, "access"] as const,
};

export function useTeam(projectId: string) {
  return useQuery({
    queryKey: teamKeys.members(projectId),
    queryFn: ({ signal }) => fetchTeam(projectId, signal),
  });
}

export function useManageAccess(slug: string, projectId: string) {
  return useQuery({
    queryKey: teamKeys.access(slug, projectId),
    queryFn: ({ signal }) => fetchManageAccess(slug, projectId, signal),
  });
}

/** A change can alter the caller's own role, so the permission list reloads with the members. */
function useRefresh(slug: string, projectId: string) {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: teamKeys.members(projectId) }),
      client.invalidateQueries({ queryKey: teamKeys.access(slug, projectId) }),
    ]);
}

export function useSetProjectRole(slug: string, projectId: string) {
  const refresh = useRefresh(slug, projectId);
  return useMutation({
    mutationFn: (input: { readonly userId: string; readonly role: "pm" | "developer" }) =>
      setProjectRole(projectId, input.userId, input.role),
    onSuccess: refresh,
  });
}

export function useRemoveProjectMember(slug: string, projectId: string) {
  const refresh = useRefresh(slug, projectId);
  return useMutation({
    mutationFn: (userId: string) => removeProjectMember(projectId, userId),
    onSuccess: refresh,
  });
}
