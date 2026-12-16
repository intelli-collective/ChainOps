import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { INestApplication } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { demoSeedExtensions } from "../scripts/demo-seed/extensions.js";
import { seedDemoDatabase } from "../scripts/demo-seed/provision.js";
import { createApi } from "../src/main.js";
import { startTestDatabase } from "./support/db/global-setup.js";
import { demoAccounts, fx } from "./support/fixtures/index.js";
import { m1Ids } from "./support/stand-ins/m1/ids.js";
import { demoDeploymentIds } from "./support/m2/demo-deployments.js";

describe("[#203] demo deployments on PostgreSQL", () => {
  const password = `${randomBytes(24).toString("hex")}!1`;
  let postgres: Awaited<ReturnType<typeof startTestDatabase>>;
  let app: INestApplication;
  let base: string;
  let storageDir: string;

  beforeAll(async () => {
    postgres = await startTestDatabase();
    // The release step writes run #128's artifact files here.
    // The api config wants a path that starts with "/"; on Windows that means the current drive.
    storageDir = (await mkdtemp(join(tmpdir(), "chainops-demo-storage-")))
      .replace(/^[A-Za-z]:/, "")
      .replaceAll("\\", "/");
    vi.stubEnv("CHAINOPS_STORAGE_DIR", storageDir);
    vi.stubEnv("DATABASE_URL", postgres.databaseUrl);
    vi.stubEnv("CHAINOPS_COOKIE_SECURE", "false");
    app = await createApi();
    await app.listen(0, "127.0.0.1");
    base = `${await app.getUrl()}/api/v1`;
  });

  afterAll(async () => {
    await app?.close();
    await postgres?.stop();
    vi.unstubAllEnvs();
    await rm(storageDir, { recursive: true, force: true });
  });

  async function signIn(email: string) {
    const response = await fetch(`${base}/auth/sign-in`, {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
      body: JSON.stringify({ email, password }),
    });
    expect(response.status).toBe(200);
    return response.headers.get("set-cookie")!.split(";")[0]!;
  }

  const seed = () => seedDemoDatabase(postgres.databaseUrl, password, demoSeedExtensions);
  const deploymentsUrl = () => `${base}/projects/${fx.project.chainVault.id}/deployments`;

  it("[AC-M2.3.F01-06] seeds once and the project member reads every status", async () => {
    expect(await seed()).toBe("seeded");
    expect(await seed()).toBe("already seeded");

    const headers = { cookie: await signIn(demoAccounts.pm.email) };
    const list = await fetch(deploymentsUrl(), { headers });
    expect(list.status).toBe(200);
    const { items } = (await list.json()) as { items: { id: string; status: string }[] };
    expect(items.map((item) => [item.id, item.status])).toEqual([
      [demoDeploymentIds.unknown, "unknown"],
      [demoDeploymentIds.pending, "pending"],
      [demoDeploymentIds.blocked, "failed"],
      [demoDeploymentIds.reverted, "failed"],
      [demoDeploymentIds.confirmed, "confirmed"],
    ]);
    for (const item of items) {
      const detail = await fetch(`${deploymentsUrl()}/${item.id}`, { headers });
      expect(detail.status).toBe(200);
    }
  });

  it("[TM7] run #128 is eligible for both targets", async () => {
    await seed();
    const headers = { cookie: await signIn(demoAccounts.developer.email) };
    const response = await fetch(`${deploymentsUrl()}/eligibility?runIds=${m1Ids.run128}`, {
      headers,
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      runs: [
        {
          approvalStatus: "approved",
          policyDecision: "allowed",
          targets: { local_hardhat: { allowed: true }, sepolia: { allowed: true } },
        },
      ],
    });
  });

  it("[AC-M2.3.F01-07] an outsider gets not found", async () => {
    await seed();
    const headers = { cookie: await signIn(demoAccounts.outsider.email) };
    for (const url of [deploymentsUrl(), `${deploymentsUrl()}/${demoDeploymentIds.unknown}`]) {
      expect((await fetch(url, { headers })).status).toBe(404);
    }
  });
});
