// The correlation ID comes from request context (nestjs-cls), added with platform/context in
// #100 (ADR-008 rule 26, BE-23). Until then the logger has no source outside HTTP requests.
type CorrelationSource = () => string | undefined;

let source: CorrelationSource = () => undefined;

/** Called once by platform/context to plug the request-context lookup into every log line. */
export function setCorrelationIdSource(next: CorrelationSource): void {
  source = next;
}

export function currentCorrelationId(): string | undefined {
  return source();
}
