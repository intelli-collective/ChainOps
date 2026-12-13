"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createEnvironment, fetchEditAccess, fetchEnvironments } from "./environments-api";
import type { CreateEnvironmentRequest } from "./environments";

export const environmentKeys = {
  list: (projectId: string) => ["m1", "environments", projectId, "list"] as const,
  access: (projectId: string) => ["m1", "environments", projectId, "access"] as const,
};

export function useEnvironments(orgId: string | undefined, projectId: string) {
  return useQuery({
    queryKey: environmentKeys.list(projectId),
    queryFn: ({ signal }) => fetchEnvironments(orgId!, projectId, signal),
    enabled: orgId !== undefined,
  });
}

export function useEditAccess(slug: string, projectId: string) {
  return useQuery({
    queryKey: environmentKeys.access(projectId),
    queryFn: ({ signal }) => fetchEditAccess(slug, projectId, signal),
  });
}

export function useCreateEnvironment(orgId: string | undefined, projectId: string) {
  const client = useQueryClient();
  return useMutation({
    // The variables hold the Sepolia RPC URL. Drop the mutation from the cache as soon as no
    // observer holds it (default is 5 minutes).
    gcTime: 0,
    mutationFn: (request: CreateEnvironmentRequest) =>
      orgId
        ? createEnvironment(orgId, projectId, request)
        : Promise.reject(new Error("Organization not loaded")),
    onSuccess: () => client.invalidateQueries({ queryKey: environmentKeys.list(projectId) }),
  });
}
