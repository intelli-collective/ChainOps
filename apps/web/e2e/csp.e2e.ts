import { expect, test } from "@playwright/test";

const ROUTES = ["/", "/docs", "/security", "/workflow", "/sign-in", "/sign-up"];

test("[AC-524-06] pages hydrate without breaking the content security policy", async ({ page }) => {
  const violations: string[] = [];
  page.on("console", (message) => {
    if (message.text().startsWith("CSP ")) violations.push(message.text());
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      console.log(`CSP ${location.pathname} ${event.effectiveDirective} ${event.blockedURI}`);
    });
  });

  for (const route of ROUTES) {
    const response = await page.goto(route, { waitUntil: "load" });
    expect(response?.headers()["content-security-policy"]).toContain("'strict-dynamic'");
    await page.waitForFunction(() => "next" in window);
  }

  expect(violations).toEqual([]);
});
