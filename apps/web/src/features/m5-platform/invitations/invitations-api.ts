// Browser calls for accepting an invitation (#187) through the typed client (ADR-003 r4). A 401
// on accept is handled by the client: sign-in, then back to this page.
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import { parseAcceptedSlug, parsePreview, type AcceptDeps } from "./accept";

type Result = { readonly data?: unknown; readonly error?: unknown; readonly response: Response };

function body(result: Result): unknown {
  if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
  return result.data;
}

export const acceptDeps: AcceptDeps = {
  async preview(token, signal) {
    return parsePreview(
      body(await api.POST("/api/v1/invitations/preview", { body: { token }, signal })),
    );
  },
  async accept(token) {
    return parseAcceptedSlug(
      body(await api.POST("/api/v1/invitations/accept", { body: { token } })),
    );
  },
};
