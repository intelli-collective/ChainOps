// DEC-M2-013 display mapping (C-025, ADR-023 rule 10.2) for the Registry screens.
// ASSUMPTION: C-036 `toWatcherDisplay` is not in packages/contracts yet (helpers.ts defers it), and
// contracts are fixed for this ticket (R4), so M2 keeps this local copy. If C-036 lands with another
// shape, replace this file with the shared helper.
import type { m3 } from "@chainops/contracts";

/** M3's exact state name, or "Not monitored" when there is no watcher. No Healthy/Degraded collapse. */
export function toWatcherDisplay(view: m3.WatcherStatusView | null | undefined): m3.WatcherDisplay {
  if (!view) return { kind: "not_monitored" };
  return { kind: "state", state: view.state, pauseReason: view.pauseReason };
}
