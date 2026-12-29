// Presence of one finding over the succeeded `main` scans of a project (SM-5, ADR-027 rule 1).
// The single rule behind both the stored state and the history, so they cannot disagree.
import type { FindingPresence } from "@chainops/contracts";

export type FindingEventKind = "first_seen" | "still_present" | "fixed" | "reappeared";

export interface FindingEvent {
  /** Index into the ordered scans. */
  readonly scan: number;
  readonly event: FindingEventKind;
}

export interface TrackedFinding {
  readonly presence: FindingPresence;
  readonly firstSeen: number;
  readonly lastSeen: number;
  /** The first scan without the finding, while it is fixed. */
  readonly fixedIn: number | null;
  readonly events: readonly FindingEvent[];
}

/** `present[n]` says whether scan n reported the finding. Null when none did. */
export function trackFinding(present: readonly boolean[]): TrackedFinding | null {
  const events: FindingEvent[] = [];
  let presence: FindingPresence | null = null;
  let firstSeen = 0;
  let lastSeen = 0;
  let fixedIn: number | null = null;

  present.forEach((seen, scan) => {
    if (seen) {
      if (presence === null) {
        firstSeen = scan;
        presence = "new";
        events.push({ scan, event: "first_seen" });
      } else if (presence === "fixed") {
        presence = "new";
        events.push({ scan, event: "reappeared" });
      } else {
        presence = "still_present";
        events.push({ scan, event: "still_present" });
      }
      lastSeen = scan;
      fixedIn = null;
    } else if (presence !== null && presence !== "fixed") {
      presence = "fixed";
      fixedIn = scan;
      events.push({ scan, event: "fixed" });
    }
  });

  return presence === null ? null : { presence, firstSeen, lastSeen, fixedIn, events };
}
