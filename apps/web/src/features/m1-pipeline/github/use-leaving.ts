import { useEffect, useState } from "react";

/**
 * True while the browser is leaving for GitHub. Pressing Back can restore this page from the
 * browser's memory exactly as it was left, so the buttons must be enabled again.
 */
export function useLeaving() {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) setLeaving(false);
    };
    window.addEventListener("pageshow", restored);
    return () => window.removeEventListener("pageshow", restored);
  }, []);
  return [leaving, setLeaving] as const;
}
