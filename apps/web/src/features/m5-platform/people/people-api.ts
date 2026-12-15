// Browser calls for the organization invitations (M5.5.F02, #167) through the typed client
// (ADR-003 r4). Responses are parsed in people.ts because the generated client has no response
// types for these routes.
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import {
  parseInvitationList,
  parseIssuedInvitation,
  type Invitation,
  type InvitationRole,
  type IssuedInvitation,
} from "./people";

type Result = { readonly data?: unknown; readonly error?: unknown; readonly response: Response };

function body(result: Result): unknown {
  if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
  return result.data;
}

export async function fetchInvitations(
  slug: string,
  signal?: AbortSignal,
): Promise<readonly Invitation[]> {
  return parseInvitationList(
    body(await api.GET("/api/v1/orgs/{slug}/invitations", { params: { path: { slug } }, signal })),
  );
}

export async function createInvitation(
  slug: string,
  input: { readonly email: string; readonly role: InvitationRole },
): Promise<IssuedInvitation> {
  return parseIssuedInvitation(
    body(
      await api.POST("/api/v1/orgs/{slug}/invitations", {
        params: { path: { slug } },
        body: input,
      }),
    ),
  );
}

export async function resendInvitation(
  slug: string,
  invitationId: string,
): Promise<IssuedInvitation> {
  return parseIssuedInvitation(
    body(
      await api.POST("/api/v1/orgs/{slug}/invitations/{invitationId}/resend", {
        params: { path: { slug, invitationId } },
      }),
    ),
  );
}

export async function revokeInvitation(slug: string, invitationId: string): Promise<void> {
  body(
    await api.DELETE("/api/v1/orgs/{slug}/invitations/{invitationId}", {
      params: { path: { slug, invitationId } },
    }),
  );
}
