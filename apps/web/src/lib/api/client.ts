import { createApiClient } from "@chainops/api-client";

type BrowserContext = {
  readonly origin: string;
  readonly returnPath: string;
  readonly redirect: (path: string) => void;
};

/** A separate client per browser context; never forward cookies to another origin. */
export function createBrowserApiClient(context: () => BrowserContext, baseUrl = "") {
  const client = createApiClient(baseUrl);
  client.use({
    onRequest({ request }) {
      if (new URL(request.url).origin !== context().origin) {
        throw new Error("The browser API client requires the same origin");
      }
      // ADR-019 r3: the browser supplies Sec-Fetch-Site and Origin. Do not forge
      // these forbidden headers or introduce a synchronizer-token mechanism.
      return new Request(request, {
        credentials: "same-origin",
        mode: "same-origin",
        redirect: "error",
      });
    },
    onResponse({ request, response }) {
      // The first-run setup routes have no session: a 401 there means a wrong setup token.
      const isSetup = new URL(request.url).pathname.startsWith("/api/v1/setup/");
      if (response.status === 401 && !isSetup) {
        const browser = context();
        const path = browser.returnPath;
        if (!path.startsWith("/sign-in")) {
          const safePath = path.startsWith("/") && !path.startsWith("//") ? path : "/";
          // ASSUMPTION: M5's sign-in page reads the return path from `returnTo` and validates it
          // again (Error-Codes.md PLATFORM_NOT_AUTHENTICATED: "keeping the return path"; no
          // parameter name is approved yet). If M5 picks another name, change only this line.
          browser.redirect(`/sign-in?returnTo=${encodeURIComponent(safePath)}`);
        }
      }
    },
  });
  return client;
}

export const api = createBrowserApiClient(() => ({
  origin: window.location.origin,
  returnPath: window.location.pathname + window.location.search,
  redirect: (path) => window.location.assign(path),
}));
