import { isoUtc } from "@chainops/contracts";

export type TimeValue = string | Date | null | undefined;
export type TimeDisplay = "dateTime" | "date" | "hour";

/** Convert a browser datetime-local field to the existing UTC filter's input shape. */
export function localDateTimeToUtcInput(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/.test(value)) return "";
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString().slice(0, -1) : "";
}

const date = { year: "numeric", month: "short", day: "2-digit" } as const;
const clock = { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" } as const;

/** Presentation only: preserve the UTC instant used by APIs, filters and exports. */
export function formatDateTime(
  value: TimeValue,
  timeZone: string,
  display: TimeDisplay = "dateTime",
): { text: string; dateTime: string } | null {
  if (value === null || value === undefined) return null;
  // Some monitoring responses use UTC seconds rather than millisecond precision.
  const normalized =
    typeof value === "string" ? value.replace(/(T\d{2}:\d{2}:\d{2})Z$/, "$1.000Z") : value;
  const time =
    normalized instanceof Date
      ? normalized.getTime()
      : isoUtc.safeParse(normalized).success
        ? Date.parse(normalized)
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
