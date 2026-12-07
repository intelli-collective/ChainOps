import {
  CancelledError,
  type Query,
  type QueryFunction,
  type QueryKey,
  type UseQueryOptions,
} from "@tanstack/react-query";
import { retryAfterSeconds } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";

export const pollingIntervals = { run: 3_000, list: 15_000, notifications: 30_000 } as const;

const MAX_TIMER_DELAY = 2_147_483_647;

export type PollingOptions<T> = {
  readonly queryKey: QueryKey;
  readonly queryFn: QueryFunction<T>;
  readonly interval?: number;
  readonly isTerminal: (data: T) => boolean;
  readonly enabled?: boolean;
};

/**
 * The next poll after a failed request. 401/403/404 will not change by asking again, so polling
 * stops until the screen is opened again; 429/503 wait at least Retry-After (API-20). Other
 * failures keep the normal interval.
 */
export function intervalAfterError(error: unknown, interval: number): number | false {
  if (!(error instanceof ApiResponseError)) return interval;
  const { status } = error.response;
  if (status === 401 || status === 403 || status === 404) return false;
  if (status === 429 || status === 503) {
    const wait = retryAfterSeconds(error.response.headers.get("Retry-After"));
    // Timers treat delays above 2^31-1 ms as 0, so a huge Retry-After must not become a tight loop.
    return Math.min(Math.max(interval, (wait ?? 0) * 1_000), MAX_TIMER_DELAY);
  }
  return interval;
}

/** Shared by the hook and observer tests; checks visibility again at each tick. */
export function pollingOptions<T>(
  options: PollingOptions<T>,
  visible: () => boolean,
): UseQueryOptions<T> {
  const visibleAtRender = visible();
  const interval = options.interval ?? pollingIntervals.list;
  const active = (data: T | undefined, isVisible: boolean) =>
    options.enabled !== false && isVisible && (data === undefined || !options.isTerminal(data));
  return {
    queryKey: options.queryKey,
    queryFn: (context) => {
      // A visibility event can arrive just before React applies new options.
      if (!visible()) throw new CancelledError({ revert: true });
      return options.queryFn(context);
    },
    enabled: (query) => active(query.state.data, visibleAtRender),
    refetchInterval: (query: Query<T, Error, T, QueryKey>) => {
      if (!active(query.state.data, visible())) return false;
      return query.state.status === "error"
        ? intervalAfterError(query.state.error, interval)
        : interval;
    },
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  };
}
