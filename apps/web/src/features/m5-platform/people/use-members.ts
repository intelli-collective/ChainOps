"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orgKeys } from "../orgs/use-orgs";
import {
  fetchMembers,
  leaveOrganization,
  removeMember,
  setMemberRole,
  type MemberFilters,
} from "./members-api";

export const memberKeys = {
  all: (slug: string) => ["m5", "orgs", slug, "members"] as const,
  page: (slug: string, filters: MemberFilters) => ["m5", "orgs", slug, "members", filters] as const,
};

export function useMembers(slug: string, filters: MemberFilters, enabled: boolean) {
  return useQuery({
    queryKey: memberKeys.page(slug, filters),
    queryFn: ({ signal }) => fetchMembers(slug, filters, signal),
    enabled,
    placeholderData: keepPreviousData,
  });
}

/** A change can alter the caller's own role and which projects they see, so those reload too. */
function useRefresh(slug: string) {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: memberKeys.all(slug) }),
      client.invalidateQueries({ queryKey: orgKeys.mine }),
      client.invalidateQueries({ queryKey: orgKeys.projects(slug) }),
    ]);
}

export function useSetMemberRole(slug: string) {
  const refresh = useRefresh(slug);
  return useMutation({
    mutationFn: (input: { readonly userId: string; readonly role: "admin" | "member" }) =>
      setMemberRole(slug, input.userId, input.role),
    onSuccess: refresh,
  });
}

export function useRemoveMember(slug: string) {
  const refresh = useRefresh(slug);
  return useMutation({
    mutationFn: (userId: string) => removeMember(slug, userId),
    onSuccess: refresh,
  });
}

/** The screen navigates away on success and then drops the organization's cached data. */
export function useLeaveOrganization(slug: string) {
  return useMutation({ mutationFn: () => leaveOrganization(slug) });
}
