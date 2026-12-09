"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orgKeys } from "../orgs/use-orgs";
import { createProject, createSepoliaEnvironment, fetchRepositories } from "./wizard-api";
import { createWithEnvironment, type CreateOutcome, type WizardDraft } from "./wizard";

export const wizardKeys = {
  repositories: (orgId: string) => ["m5", "wizard", orgId, "repositories"] as const,
};

export function useRepositories(orgId: string | undefined) {
  return useQuery({
    queryKey: wizardKeys.repositories(orgId ?? ""),
    queryFn: ({ signal }) => fetchRepositories(orgId!, signal),
    enabled: orgId !== undefined,
  });
}

export function useCreateProject(slug: string, orgId: string | undefined) {
  const client = useQueryClient();
  return useMutation({
    // The variables hold the draft, including the Sepolia RPC URL. Drop the mutation from the
    // cache as soon as no observer holds it (default is 5 minutes).
    gcTime: 0,
    mutationFn: (input: {
      readonly draft: WizardDraft;
      readonly idempotencyKey: string;
    }): Promise<CreateOutcome> =>
      createWithEnvironment(
        {
          createProject: (body, key) => createProject(slug, body, key),
          // Without an organization ID the environment cannot be saved: the call fails, the
          // project is kept and the user is pointed at the environments page.
          createEnvironment: (projectId, rpcUrl) =>
            orgId
              ? createSepoliaEnvironment(orgId, projectId, rpcUrl)
              : Promise.reject(new Error("Organization not loaded")),
        },
        input.draft,
        input.idempotencyKey,
      ),
    // The linked repository must show as taken the next time the wizard opens.
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: orgKeys.projects(slug) }),
        client.invalidateQueries({ queryKey: wizardKeys.repositories(orgId ?? "") }),
      ]),
  });
}
