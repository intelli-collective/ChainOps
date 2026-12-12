import type { INestApplication } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApi } from "../../main.js";
import { apiDocsEnabled } from "./api-docs.js";

describe("apiDocsEnabled", () => {
  it.each([
    ["development", "local", true],
    ["development", "hosted", false],
    ["production", "local", false],
    ["test", "local", false],
    ["production", "hosted", false],
  ])("[S-03] NODE_ENV=%s with profile %s gives %s", (nodeEnv, profile, expected) => {
    expect(apiDocsEnabled(nodeEnv, profile)).toBe(expected);
  });
});

async function startWith(env: Record<string, string>) {
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  const app: INestApplication = await createApi();
  await app.listen(0, "127.0.0.1");
  return { app, url: await app.getUrl() };
}

describe("/api/docs in development", () => {
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
    ({ app, url } = await startWith({
      NODE_ENV: "development",
      CHAINOPS_INSTALL_PROFILE: "local",
    }));
  });

  afterAll(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  it("[S-03] serves the page and the files it loads", async () => {
    const page = await fetch(`${url}/api/docs`);
    const html = await page.text();

    expect(page.status).toBe(200);
    expect(page.headers.get("content-type")).toContain("text/html");
    const assets = [...html.matchAll(/(?:src|href)="(\.\/[^"]+\.(?:js|css))"/g)].map(
      (match) => match[1] ?? "",
    );
    expect(assets.length).toBeGreaterThan(0);
    for (const asset of assets) {
      const response = await fetch(new URL(asset, `${url}/api/docs`));
      expect(`${asset} ${response.status}`).toBe(`${asset} 200`);
      await response.body?.cancel();
    }
  });

  it("[S-03] explains Origin, the cookie session and Idempotency-Key", async () => {
    const response = await fetch(`${url}/api/docs-json`);
    const document = (await response.json()) as {
      info: { description: string };
      paths: Record<string, unknown>;
    };

    expect(document.info.description).toContain("**Origin.**");
    expect(document.info.description).toContain("**Cookie session.**");
    expect(document.info.description).toContain("**Idempotency-Key.**");
    expect(document.paths).toHaveProperty("/api/v1/health/live");
  });
});

describe("/api/docs on the hosted profile", () => {
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
    // Development on purpose: the profile alone must keep the page away. Hosted needs https.
    ({ app, url } = await startWith({
      NODE_ENV: "development",
      CHAINOPS_INSTALL_PROFILE: "hosted",
      CHAINOPS_PUBLIC_URL: "https://chainops.example",
    }));
  });

  afterAll(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  it.each(["/api/docs", "/api/docs-json", "/api/docs-yaml", "/api/docs/swagger-ui-init.js"])(
    "[S-03] answers %s with a Problem Details 404",
    async (path) => {
      const response = await fetch(`${url}${path}`);

      expect(response.status).toBe(404);
      expect(response.headers.get("content-type")).toContain("application/problem+json");
      await response.body?.cancel();
    },
  );
});
