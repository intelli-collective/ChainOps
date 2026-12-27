import { isoUtc } from "@chainops/contracts";

const thresholds = [
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
  ["second", 1_000],
] as const;

type RelativeTime = { text: string; dateTime: string };

export function formatRelativeTime(
  timestamp: string | Date,
  {
    now,
    locale = "en",
    timeZone = "UTC",
  }: { now: number | Date; locale?: string; timeZone?: string },
): RelativeTime | null {
  const time =
    typeof timestamp === "string"
      ? isoUtc.safeParse(timestamp).success
        ? Date.parse(timestamp)
        : NaN
      : timestamp.getTime();
  const reference = Number(now);
  if (!Number.isFinite(time) || !Number.isFinite(reference)) return null;

  const dateTime = new Date(time).toISOString();
  const elapsed = time - reference;
  const distance = Math.abs(elapsed);
  if (distance >= 7 * thresholds[0][1]) {
    return {
      text: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone }).format(time),
      dateTime,
    };
  }

  const unit = thresholds.find(([, milliseconds]) => distance >= milliseconds) ?? thresholds[3];
  const amount = Math.trunc(elapsed / unit[1]);
  const text = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "long" }).format(
    amount === 0 ? 0 : amount,
    unit[0],
  );
  return { text, dateTime };
}
