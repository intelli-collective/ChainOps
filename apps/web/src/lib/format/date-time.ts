import { isoUtc } from "@chainops/contracts";

export type TimeValue = string | Date | null | undefined;
export type TimeDisplay = "dateTime" | "date" | "hour";

const date = { year: "numeric", month: "short", day: "2-digit" } as const;
const clock = { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" } as const;

/** Presentation only: preserve the UTC instant used by APIs, filters and exports. */
export function formatDateTime(
  value: TimeValue,
  timeZone: string,
  display: TimeDisplay = "dateTime",
): { text: string; dateTime: string } | null {
  if (value === null || value === undefined) return null;
  const time =
    value instanceof Date
      ? value.getTime()
      : isoUtc.safeParse(value).success
        ? Date.parse(value)
        : NaN;
  if (!Number.isFinite(time)) return null;
  const options: Intl.DateTimeFormatOptions =
    display === "date"
      ? date
      : display === "hour"
        ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }
        : { ...date, ...clock, timeZoneName: "shortOffset" };
  try {
    return {
      text: new Intl.DateTimeFormat("en-GB", { ...options, timeZone }).format(time),
      dateTime: new Date(time).toISOString(),
    };
  } catch {
    return null;
  }
}
