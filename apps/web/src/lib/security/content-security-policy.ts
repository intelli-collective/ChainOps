/**
 * The web app's strict CSP (ADR-021 r5.5): only scripts carrying this request's nonce, and what
 * they load, may run. Built per request by `proxy.ts`.
 */
export function contentSecurityPolicy(nonce: string, development: boolean): string {
  const policy: Record<string, string> = {
    "default-src": "'self'",
    // React needs eval in development only (Next.js CSP guide).
    "script-src": `'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""}`,
    // The dev server injects <style> tags without a nonce.
    "style-src": development ? "'self' 'unsafe-inline'" : `'self' 'nonce-${nonce}'`,
    // `next/image` renders style attributes on the server; a nonce cannot cover attributes.
    "style-src-attr": "'unsafe-inline'",
    "img-src": "'self' blob: data:",
    "font-src": "'self'",
    "connect-src": development ? "'self' ws: wss:" : "'self'",
    "object-src": "'none'",
    "base-uri": "'self'",
    // The GitHub App manifest flow posts a form to github.com (ADR-018).
    "form-action": "'self' https://github.com",
    "frame-ancestors": "'none'",
  };
  return Object.entries(policy)
    .map(([name, value]) => `${name} ${value}`)
    .join("; ");
}
