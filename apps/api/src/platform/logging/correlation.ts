// The correlation ID comes from request context (nestjs-cls); PlatformContextModule plugs the
// lookup in at start-up (ADR-008 rule 26, BE-23). Outside a context the source returns undefined.
type CorrelationSource = () => string | undefined;

let source: CorrelationSource = () => undefined;

/** Called once by platform/context to plug the request-context lookup into every log line. */
export function setCorrelationIdSource(next: CorrelationSource): void {
  source = next;
}

export function currentCorrelationId(): string | undefined {
  return source();
}
