"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createInvitation,
  fetchInvitations,
  resendInvitation,
  revokeInvitation,
} from "./people-api";
import type { InvitationRole } from "./people";

// Keys carry the resource they read; no cache is shared across accounts (lib/api README).
export const invitationKeys = {
  list: (slug: string) => ["m5", "orgs", slug, "invitations"] as const,
};

/** `enabled` is false for a role that cannot invite: the API would refuse the read. */
export function useInvitations(slug: string, enabled: boolean) {
  return useQuery({
    queryKey: invitationKeys.list(slug),
    queryFn: ({ signal }) => fetchInvitations(slug, signal),
    enabled,
  });
}

export function useCreateInvitation(slug: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { readonly email: string; readonly role: InvitationRole }) =>
      createInvitation(slug, input),
    onSuccess: () => client.invalidateQueries({ queryKey: invitationKeys.list(slug) }),
  });
}

export function useResendInvitation(slug: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: string) => resendInvitation(slug, invitationId),
    onSuccess: () => client.invalidateQueries({ queryKey: invitationKeys.list(slug) }),
  });
}

export function useRevokeInvitation(slug: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: string) => revokeInvitation(slug, invitationId),
    onSuccess: () => client.invalidateQueries({ queryKey: invitationKeys.list(slug) }),
  });
}
