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
import { demoRunId } from "./support/m1/demo-runs.js";

describe("[#220] demo scans on PostgreSQL", () => {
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
  const scansUrl = () => `${base}/projects/${fx.project.chainVault.id}/security/scans`;
  type Scan = { scanId: string; runId: string; findingCounts: Record<string, number> };

  it("[AC-M4.1.F02-01] the PM sees a scan with findings and a clean scan, and opens a finding", async () => {
    expect(await seed()).toBe("seeded");
    const headers = { cookie: await signIn(demoAccounts.pm.email) };
    const list = await fetch(scansUrl(), { headers });
    expect(list.status).toBe(200);
    const { items } = (await list.json()) as { items: Scan[] };
    const blocked = items.find((item) => item.runId === demoRunId(131));
    const clean = items.find((item) => item.runId === demoRunId(128));
    expect(blocked?.findingCounts).toMatchObject({ high: 1, medium: 2, low: 1 });
    expect(clean?.findingCounts).toEqual({
      high: 0,
      medium: 0,
      low: 0,
      informational: 0,
      optimization: 0,
    });

    const high = (await (
      await fetch(`${scansUrl()}/${blocked?.scanId}/findings?severity=high`, { headers })
    ).json()) as { items: { ordinal: number; file: string | null; line: number | null }[] };
    expect(high.items).toHaveLength(1);
    const opened = await fetch(
      `${scansUrl()}/${blocked?.scanId}/findings/${high.items[0]?.ordinal}`,
      { headers },
    );
    expect(opened.status).toBe(200);
    expect(await opened.json()).toMatchObject({ finding: { severity: "high" } });

    // The clean scan is an empty page.
    expect(
      await (await fetch(`${scansUrl()}/${clean?.scanId}/findings`, { headers })).json(),
    ).toEqual({ items: [], nextCursor: null });
  });

  it("[#538] the seeded scans show the policy result and compare #131 with #128 on main", async () => {
    await seed();
    const headers = { cookie: await signIn(demoAccounts.pm.email) };
    type Item = {
      scanId: string;
      runId: string;
      policy: { decision: string } | null;
      changes: { baselineScanId: string; added: number; persistent: number; fixed: number } | null;
    };
    const { items } = (await (await fetch(scansUrl(), { headers })).json()) as { items: Item[] };
    const blocked = items.find((item) => item.runId === demoRunId(131));
    const clean = items.find((item) => item.runId === demoRunId(128));
    // The policy results are the ones the governance seed recorded, not inferred from findings.
    expect(blocked?.policy?.decision).toBe("blocked");
    expect(clean?.policy?.decision).toBe("allowed");
    // #128 is the older scan and has nothing before it; #131 is compared with #128.
    expect(clean?.changes).toBeNull();
    expect(blocked?.changes).toEqual({
      baselineScanId: clean?.scanId,
      added: 8,
      persistent: 0,
      fixed: 0,
    });
    const panel = await fetch(`${scansUrl()}/${blocked?.scanId}/policy`, { headers });
    expect(await panel.json()).toMatchObject({
      policy: { current: { decision: "blocked", rules: expect.any(Array) as unknown } },
    });
  });

  it("[#220] an outsider gets not found", async () => {
    await seed();
    const headers = { cookie: await signIn(demoAccounts.outsider.email) };
    expect((await fetch(scansUrl(), { headers })).status).toBe(404);
  });
});
