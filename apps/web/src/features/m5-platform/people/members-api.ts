// Browser calls for the organization members (#150) through the typed client (ADR-003 r4).
// Responses are parsed in members.ts because the generated client has no response types here.
import type { OrgRole } from "@chainops/contracts";
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import { parseMemberPage, type MemberPage } from "./members";

type Result = { readonly data?: unknown; readonly error?: unknown; readonly response: Response };

function body(result: Result): unknown {
  if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
  return result.data;
}

export type MemberFilters = {
  readonly q: string;
  readonly role: OrgRole | "";
  readonly cursor: string | null;
};

export async function fetchMembers(
  slug: string,
  filters: MemberFilters,
  signal?: AbortSignal,
): Promise<MemberPage> {
  const query = {
    ...(filters.q ? { q: filters.q } : {}),
    ...(filters.role ? { role: filters.role } : {}),
    ...(filters.cursor ? { cursor: filters.cursor } : {}),
  };
  return parseMemberPage(
    body(
      await api.GET("/api/v1/orgs/{slug}/members", {
        params: { path: { slug }, query },
        signal,
      }),
    ),
  );
}

export async function setMemberRole(
  slug: string,
  userId: string,
  role: "admin" | "member",
): Promise<void> {
  body(
    await api.POST("/api/v1/orgs/{slug}/members/{userId}/set-role", {
      params: { path: { slug, userId } },
      body: { role },
    }),
  );
}

export async function removeMember(slug: string, userId: string): Promise<void> {
  body(
    await api.DELETE("/api/v1/orgs/{slug}/members/{userId}", {
      params: { path: { slug, userId } },
    }),
  );
}

export async function leaveOrganization(slug: string): Promise<void> {
  body(await api.POST("/api/v1/orgs/{slug}/leave", { params: { path: { slug } } }));
}
