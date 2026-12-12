// The browsable API docs page at /api/docs (S-03, #412). Development only: the routes are plain
// Express handlers outside the guards, so they must never exist on a real install.
import type { INestApplication } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { SwaggerModule } from "@nestjs/swagger";
import { buildOpenApiDocument } from "./openapi.document.js";

export const API_DOCS_PATH = "api/docs";

/**
 * The guide at the top of the page. It is added to the served document only, so the committed
 * openapi.json is unchanged.
 * ASSUMPTION: "the guide" of S-03 is this text, not a separate file.
 */
const GUIDE = `
## How to try an endpoint

**Origin.** Open this page on the web app's address, by default
\`http://localhost:3000/api/docs\`. Requests that change data (POST, PUT, PATCH, DELETE) must come
from the same origin as the page, or the API answers 403 \`PLATFORM_CSRF_REJECTED\`.

**Cookie session.** Run \`POST /api/v1/auth/sign-in\` here (or create an account first with
\`POST /api/v1/auth/sign-up\`). The API sets an \`HttpOnly\` session cookie and the browser sends it
with every later request. There is nothing to copy and no "Authorize" button.
\`POST /api/v1/auth/sign-out\` ends the session.

**Idempotency-Key.** A UUID that names one command, so a retry does not run it twice. Where an
operation lists the header, fill in a new UUID; \`crypto.randomUUID()\` in the browser console
makes one. Sending the same key and body again returns the first answer. The same key with a
different request is refused (422), and so is a repeat while the first is still running (409).
`;

/** Both settings must say "a developer's machine", so one wrong setting cannot expose the page. */
export function apiDocsEnabled(nodeEnv: string, installProfile: string): boolean {
  return nodeEnv === "development" && installProfile === "local";
}

/** Adds the page when allowed. Call before `app.init()`, so its routes precede the 404. */
export function setupApiDocs(app: INestApplication): void {
  const config = app.get(ConfigService);
  const enabled = apiDocsEnabled(
    config.getOrThrow<string>("NODE_ENV"),
    config.getOrThrow<string>("CHAINOPS_INSTALL_PROFILE"),
  );
  if (!enabled) return;
  SwaggerModule.setup(API_DOCS_PATH, app, () => {
    const document = buildOpenApiDocument(app);
    return { ...document, info: { ...document.info, description: GUIDE } };
  });
}
