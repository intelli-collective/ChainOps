"use client";

import { useSyncExternalStore } from "react";
import { formatDateTime, type TimeDisplay, type TimeValue } from "#format/date-time";

const subscribe = () => () => {};
const serverTimeZone = () => "UTC";
const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

/** Use the same UTC snapshot during SSR/hydration, then show the browser timezone. */
export function useDisplayTimeZone(): string {
  return useSyncExternalStore(subscribe, browserTimeZone, serverTimeZone);
}

export function LocalTime({
  value,
  display = "dateTime",
  className,
}: {
  readonly value: TimeValue;
  readonly display?: TimeDisplay;
  readonly className?: string;
}) {
  const timeZone = useDisplayTimeZone();
  const formatted = formatDateTime(value, timeZone, display);
  if (!formatted) return <>—</>;
  return (
    <time
      className={className}
      dateTime={formatted.dateTime}
      title={`${formatted.dateTime} · ${timeZone}`}
    >
      {formatted.text}
    </time>
  );
}

export function LocalTimeZone() {
  return <>{useDisplayTimeZone()}</>;
}
