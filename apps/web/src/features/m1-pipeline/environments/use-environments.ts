"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createEnvironment,
  fetchBalance,
  fetchEditAccess,
  fetchEnvironments,
  testConnection,
  updateEnvironment,
} from "./environments-api";
import type { CreateEnvironmentRequest, UpdateEnvironmentRequest } from "./environments";

export const environmentKeys = {
  list: (projectId: string) => ["m1", "environments", projectId, "list"] as const,
  balance: (projectId: string, environmentId: string) =>
    ["m1", "environments", projectId, "balance", environmentId] as const,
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

export function useUpdateEnvironment(orgId: string | undefined, projectId: string, id: string) {
  const client = useQueryClient();
  return useMutation({
    gcTime: 0, // the variables can hold a new RPC URL
    mutationFn: (request: UpdateEnvironmentRequest) =>
      orgId
        ? updateEnvironment(orgId, projectId, id, request)
        : Promise.reject(new Error("Organization not loaded")),
    onSuccess: () => client.invalidateQueries({ queryKey: ["m1", "environments", projectId] }),
  });
}

/** Read on page view and on demand; no timer (LATER-M1-014). */
export function useBalance(orgId: string | undefined, projectId: string, id: string) {
  return useQuery({
    queryKey: environmentKeys.balance(projectId, id),
    queryFn: ({ signal }) => fetchBalance(orgId!, projectId, id, signal),
    enabled: orgId !== undefined,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useTestConnection(orgId: string | undefined, projectId: string, id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () =>
      orgId
        ? testConnection(orgId, projectId, id)
        : Promise.reject(new Error("Organization not loaded")),
    // The test updates the stored status and reads the balance, so refresh both.
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: environmentKeys.list(projectId) }),
        client.invalidateQueries({ queryKey: environmentKeys.balance(projectId, id) }),
      ]),
  });
}
