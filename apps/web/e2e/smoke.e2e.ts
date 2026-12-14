import { expect, test } from "@playwright/test";
import { resetChain } from "./support/stack";

test.beforeAll(() => {
  resetChain();
});

test("[AC-T-P-018-01] the home page loads on the Compose stack", async ({ page }) => {
  const response = await page.goto("/");

  expect(response?.ok()).toBe(true);
  await expect(page.getByRole("heading", { level: 1, name: /Build\. Validate\./ })).toBeVisible();
});
