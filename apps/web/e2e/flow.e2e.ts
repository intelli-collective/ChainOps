// The demo flow from sign-up to alert on the Compose stack (#194, #195, #280), with GitHub
// replaced by the fake in infra/compose/e2e. Everything else is real: build, Slither, policy,
// deployment to the local chain, watcher, alert, notification and audit. Nothing is seeded.
import { expect, test, type Page } from "@playwright/test";
import {
  chainRpc,
  hasFakeGitHub,
  resetChain,
  signedPush,
  verificationLinks,
} from "./support/stack";

// Public development accounts of the local Hardhat chain.
const DEPLOYER = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
const ARBITER = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const PAYEE = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
const DEPOSIT_SELECTOR = "0xd0e30db0";
const API = process.env.CHAINOPS_E2E_API_URL ?? "http://127.0.0.1:3001";

// On a laptop without `.e2e/` the flow is skipped; in CI it must run.
test.skip(!hasFakeGitHub && process.env.CI !== "true", "needs the stack with compose.e2e.yaml");

/** Reloads until the assertions pass: these pages show work the worker does later. */
async function reloadUntil(page: Page, url: string, check: () => Promise<void>, timeout: number) {
  await expect(async () => {
    await page.goto(url);
    await check();
  }).toPass({ timeout, intervals: [5_000] });
}

async function waitForPassedRun(page: Page, url: string, outcome: RegExp) {
  await reloadUntil(
    page,
    url,
    async () => {
      await expect(page.getByRole("main")).toContainText(outcome, { timeout: 3_000 });
      // The outcome may be published before Cleanup finishes.
      for (const stage of ["Checkout", "Build", "Test", "Slither", "Policy", "Cleanup"]) {
        await expect(page.getByRole("button", { name: `${stage} passed` })).toBeVisible({
          timeout: 5_000,
        });
      }
    },
    5 * 60_000,
  );
}

test("[AC-M1.3.F02] [AC-M1.4.F01] [AC-M4.4.F02] sign-up to alert on real data", async ({
  page,
}) => {
  test.setTimeout(15 * 60_000);
  resetChain();
  const id = Date.now();
  const main = page.getByRole("main");

  await test.step("sign up and verify the e-mail address", async () => {
    const before = new Set(verificationLinks());
    await page.goto("/sign-up");
    await page.getByLabel("Full name").fill("E2E Lead");
    await page.getByLabel("Email address").fill(`lead-${id}@example.test`);
    await page.locator("input[type=password]").fill(`E2e-${id}!pass`);
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Create account" }).click();
    let link: string | undefined;
    await expect(() => {
      link = verificationLinks().find((candidate) => !before.has(candidate));
      expect(link, "a verification link in the worker log").toBeDefined();
    }).toPass({ timeout: 60_000 });
    await page.goto(link!);
    await expect(main).toContainText("Email address confirmed");
  });

  const orgPath = `/orgs/e2e-org-${id}`;
  await test.step("create the organization", async () => {
    await page.goto("/orgs/new");
    await page.getByLabel("Organization name").fill(`E2E Org ${id}`);
    await page.getByRole("button", { name: /Create organization/ }).click();
    await page.waitForURL(`**${orgPath}`);
  });

  await test.step("connect GitHub", async () => {
    // The browser is outside the Compose network, so GitHub's authorize page is answered here.
    await page.route("https://github.com/**", async (route) => {
      const state = new URL(route.request().url()).searchParams.get("state") ?? "";
      await route.fulfill({
        status: 302,
        headers: {
          location: `http://localhost:3000/setup?code=${id}&state=${encodeURIComponent(state)}`,
        },
      });
    });
    await page.goto(`${orgPath}/integrations`);
    await page.getByRole("button", { name: /Connect GitHub/ }).click();
    await expect(main).toContainText(/Connected\s*e2e-owner/, { timeout: 30_000 });
  });

  let projectPath = "";
  await test.step("create the project; its first run passes", async () => {
    await page.goto(`${orgPath}/projects/new`);
    await page.getByLabel("Project name").fill("Escrow");
    await page.getByRole("button", { name: /Continue to repository/ }).click();
    await page
      .getByRole("combobox", { name: "Repository" })
      .selectOption({ label: "e2e-owner/chainvault" });
    await page.getByRole("button", { name: /Connect repository →/ }).click();
    await page.getByRole("button", { name: /Invite team/ }).click();
    await page.getByRole("button", { name: /Continue to review/ }).click();
    await page.getByRole("button", { name: /Create project/ }).click();
    await page.waitForURL("**/build");
    projectPath = new URL(page.url()).pathname.replace(/\/build$/, "");
    await waitForPassedRun(page, `${projectPath}/build/runs/1`, /Passed\s*Triggered/);
  });

  await test.step("a push delivered twice makes one run, which passes every stage", async () => {
    // The pusher is not the lead, so the lead may approve the run.
    const push = signedPush(id, "developer@example.test");
    for (let delivery = 0; delivery < 2; delivery++) {
      const response = await page.request.post(`${API}/api/v1/github/webhook`, {
        headers: push.headers,
        data: push.body,
      });
      expect(response.ok()).toBe(true);
    }
    await waitForPassedRun(page, `${projectPath}/build/runs/2`, /Passed\s*Triggered by push/);
    await page.goto(`${projectPath}/build`);
    await expect(page.getByRole("row", { name: /^#\d/ })).toHaveCount(2);
  });

  await test.step("add the Local environment", async () => {
    await page.goto(`${projectPath}/environments/new`);
    await page.getByRole("textbox", { name: "Name" }).fill("Local");
    await page.getByRole("button", { name: "Save environment" }).click();
    await expect(main).toContainText("Reachable");
  });

  await test.step("approve the run under default policy version 1", async () => {
    await page.goto(`${projectPath}/approvals`);
    await test.step("[AC-M4.4.F01-01] the passed main run appears in Pending", async () => {
      await page.getByLabel("Status").selectOption("pending");
      const run = page.getByRole("row").filter({
        has: page.getByRole("link", { name: "Review run #2", exact: true }),
      });
      await expect(run.getByText("Pending Approval", { exact: true })).toBeVisible();
      await run.getByRole("link", { name: "Review run #2", exact: true }).click();
    });
    await expect(main).toContainText("Policy review required (v1)");
    await page.getByRole("button", { name: "Approve" }).click();
    await page.getByRole("button", { name: "Confirm approval" }).click();
    await expect(page.getByRole("heading", { name: "Run approved" })).toBeVisible();
  });

  await test.step("deploy to Local and see it in the registry", async () => {
    await page.goto(`${projectPath}/deployments/new`);
    await page.getByRole("radio", { name: "Run #2" }).check();
    await page.getByRole("radio", { name: "Escrow", exact: true }).check();
    await page.getByRole("button", { name: /Continue to Network/ }).click();
    await page.getByRole("radio", { name: "Local" }).check();
    await page.getByRole("button", { name: "Continue to Parameters" }).click();
    await page.getByRole("textbox", { name: /arbiter_/ }).fill(ARBITER);
    await page.getByRole("textbox", { name: /payee_/ }).fill(PAYEE);
    await page.getByRole("button", { name: "Validate parameters" }).click();
    await page.getByRole("button", { name: "Continue to Review" }).click();
    await page.getByRole("button", { name: "Deploy now" }).click();
    await expect(page.getByRole("heading", { name: "Deployment confirmed" })).toBeVisible({
      timeout: 60_000,
    });
    await page.goto(`${projectPath}/registry`);
    await expect(page.getByRole("row", { name: /Escrow v1 .*Local Hardhat/ })).toBeVisible();
  });

  await test.step("a deposit raises an alert", async () => {
    await page.goto(`${projectPath}/alerts/rules/new`);
    await page.getByRole("textbox", { name: "Name" }).fill("Deposit received");
    const contract = page.getByRole("combobox", { name: "Contract" });
    await contract.selectOption({ index: 1 });
    const address = /0x[0-9a-fA-F]{40}/.exec(
      (await contract.locator("option:checked").textContent()) ?? "",
    )?.[0];
    expect(address).toBeDefined();
    await page
      .getByRole("combobox", { name: "Event", exact: true })
      .selectOption({ label: "Deposited(address,uint256)" });
    await page.getByRole("textbox", { name: "Threshold" }).fill("0");
    await page.getByRole("spinbutton", { name: /Time window/ }).fill("1");
    await page.getByRole("button", { name: "Save rule" }).click();
    await page.waitForURL("**/alerts/rules");
    chainRpc("eth_sendTransaction", [
      { from: DEPLOYER, to: address, value: "0x1", data: DEPOSIT_SELECTOR },
    ]);
    // The alert is raised when its window has closed in chain time, which moves with blocks.
    await expect(async () => {
      chainRpc("evm_mine");
      await page.goto(`${projectPath}/alerts`);
      await expect(page.getByRole("row", { name: /Deposit received.*Open/ })).toBeVisible({
        timeout: 3_000,
      });
    }).toPass({ timeout: 3 * 60_000, intervals: [10_000] });
  });

  await test.step("the notification and the audit trail record it", async () => {
    await page.goto("/notifications");
    await expect(page.getByRole("heading", { name: "Deposit received" })).toBeVisible();
    await page.goto(`${projectPath}/audit`);
    for (const event of [
      "Project created",
      "Run approved",
      "Deployment confirmed",
      "Watcher added",
    ]) {
      await expect(page.getByRole("row", { name: new RegExp(event) })).toBeVisible();
    }
  });

  await test.step("[#184/F-06] an Allowed run is auto-approved for Local after a policy save", async () => {
    await page.goto(`${projectPath}/security/policies`);
    const humanApproval = page.getByRole("switch", { name: "Require human approval" });
    await expect(humanApproval).toHaveAttribute("aria-checked", "true");
    await humanApproval.click();

    // Run #2 reached Review required with this same source. Clear those rules
    // so the next run can be Allowed while keeping the blocking rules in place.
    for (const rule of await page.getByRole("switch", { name: /^Review .* findings$/ }).all()) {
      if ((await rule.getAttribute("aria-checked")) === "true") await rule.click();
    }
    await page.getByRole("button", { name: "Save changes" }).click();
    await page.getByRole("button", { name: "Save without re-checking" }).click();
    await expect(main).toContainText("Policy v2");

    const push = signedPush(id, "developer@example.test");
    const response = await page.request.post(`${API}/api/v1/github/webhook`, {
      headers: push.headers,
      data: push.body,
    });
    expect(response.ok()).toBe(true);

    await reloadUntil(
      page,
      `${projectPath}/approvals`,
      async () => {
        await page.getByLabel("Status").selectOption("auto_approved_local_only");
        const run = page.getByRole("row").filter({
          has: page.getByRole("link", { name: "View run #3", exact: true }),
        });
        await expect(run.getByText("Auto-approved — Local only", { exact: true })).toBeVisible({
          timeout: 3_000,
        });
      },
      5 * 60_000,
    );
  });
});
