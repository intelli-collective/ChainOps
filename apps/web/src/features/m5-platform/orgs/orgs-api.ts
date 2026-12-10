// Browser calls for M5.3.F01/F02 through the typed client (ADR-003 r4). Responses are parsed in
// orgs.ts because the generated client has no response types for these routes.
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import {
  parseOrgProjects,
  parseOrganization,
  parseOrganizationList,
  type OrgProjects,
  type Organization,
  type TeamSize,
} from "./orgs";

type Result = { readonly data?: unknown; readonly error?: unknown; readonly response: Response };

function body(result: Result): unknown {
  if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
  return result.data;
}

export async function fetchMyOrganizations(signal?: AbortSignal): Promise<readonly Organization[]> {
  return parseOrganizationList(body(await api.GET("/api/v1/orgs", { signal })));
}

export async function fetchOrgProjects(slug: string, signal?: AbortSignal): Promise<OrgProjects> {
  return parseOrgProjects(
    body(await api.GET("/api/v1/orgs/{slug}/projects", { params: { path: { slug } }, signal })),
  );
}

export async function createOrganization(input: {
  readonly name: string;
  readonly slug: string;
  readonly teamSize: TeamSize;
}): Promise<Organization> {
  return parseOrganization(body(await api.POST("/api/v1/orgs", { body: input })));
}
