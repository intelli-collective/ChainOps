/**
 * 503 body for readiness (ADR-007 rule 6, API-10). No hostnames, versions or causes (HLT-04).
 * ASSUMPTION: the shared problem+json mapping arrives with #100; this body follows the same
 * shape so the switch is a refactor, not a change for clients.
 */
export function unavailableProblem(correlationId?: string) {
  return {
    type: "urn:chainops:problem:platform-unavailable",
    title: "ChainOps is temporarily unavailable. Try again shortly.",
    status: 503,
    code: "PLATFORM_UNAVAILABLE",
    ...(correlationId ? { correlationId } : {}),
  } as const;
}
