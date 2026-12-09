"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orgKeys } from "../orgs/use-orgs";
import { createProject, createSepoliaEnvironment, fetchRepositories } from "./wizard-api";
import { toCreateProjectBody, type CreatedProject, type WizardDraft } from "./wizard";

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

export type CreateOutcome = {
  readonly project: CreatedProject;
  /** `failed`: the project exists, only the Sepolia environment was not saved. */
  readonly environment: "none" | "created" | "failed";
  readonly environmentError?: unknown;
};

export function useCreateProject(slug: string, orgId: string | undefined) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      readonly draft: WizardDraft;
      readonly idempotencyKey: string;
    }): Promise<CreateOutcome> => {
      const project = await createProject(
        slug,
        toCreateProjectBody(input.draft),
        input.idempotencyKey,
      );
      const rpcUrl = input.draft.sepoliaRpcUrl.trim();
      if (!rpcUrl || !orgId) return { project, environment: "none" };
      try {
        await createSepoliaEnvironment(orgId, project.projectId, rpcUrl);
        return { project, environment: "created" };
      } catch (environmentError) {
        return { project, environment: "failed", environmentError };
      }
    },
    onSuccess: () => client.invalidateQueries({ queryKey: orgKeys.projects(slug) }),
  });
}
