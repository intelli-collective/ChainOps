import { ApiResponseError } from "#api/response-error";

/** Wrap a typed api.GET callback; keep each resource's ETag with its own data. */
export function createPolledQuery<T>(
  read: (
    headers: Record<string, string>,
    signal: AbortSignal,
  ) => Promise<{
    data?: T;
    error?: unknown;
    response: Response;
  }>,
) {
  let cached: { data: T; etag: string | null } | undefined;
  return async ({ signal }: { signal: AbortSignal }): Promise<T> => {
    const result = await read(cached?.etag ? { "If-None-Match": cached.etag } : {}, signal);
    signal.throwIfAborted();
    if (result.response.status === 304 && cached) return cached.data;
    if (!result.response.ok || result.data === undefined) {
      cached = undefined;
      throw new ApiResponseError(result.error, result.response);
    }
    cached = { data: result.data, etag: result.response.headers.get("ETag") };
    return cached.data;
  };
}
