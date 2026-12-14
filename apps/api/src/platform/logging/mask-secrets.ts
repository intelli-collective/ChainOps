/** Text that replaces a secret in logs (Logging-and-Health terms). */
export const REDACTED = "[REDACTED]";

// Shorter values would mask ordinary words; real secrets are much longer (ADR-009 rule 5).
const MIN_SECRET_LENGTH = 8;

/**
 * Replaces every occurrence of a known secret value with [REDACTED] (ADR-009 rule 10).
 * Also matches the JSON-escaped form, so a multi-line PEM key is caught inside a log line.
 * Used by the platform logger. Run logs use `StreamMasker` instead (LOG-10).
 */
export function maskSecrets(text: string, knownSecrets: Iterable<string>): string {
  const forms = new Set<string>();
  for (const secret of knownSecrets) {
    if (secret.length < MIN_SECRET_LENGTH) continue;
    forms.add(secret);
    forms.add(JSON.stringify(secret).slice(1, -1));
  }
  let masked = text;
  // Longest first, so a secret that contains another one is masked whole.
  for (const form of [...forms].sort((a, b) => b.length - a.length)) {
    masked = masked.replaceAll(form, REDACTED);
  }
  return masked;
}
