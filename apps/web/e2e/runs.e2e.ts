import { expect, test } from "@playwright/test";
import { links, type ProjectId } from "@chainops/contracts";

test("[AC-M1.4.F02] a signed-out run deep link keeps its return path at sign-in", async ({
  page,
}) => {
  const errors: string[] = [];
  const apiResponses: { path: string; status: number }[] = [];
  const consoleErrors: string[] = [];
  const failedRequests: { path: string; error: string | null }[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("requestfailed", (request) =>
    failedRequests.push({
      path: new URL(request.url()).pathname,
      error: request.failure()?.errorText ?? null,
    }),
  );
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (url.pathname.startsWith("/api/"))
      apiResponses.push({ path: url.pathname, status: response.status() });
  });
  const path = links.run("chainops-team", "019ae000-0000-7000-8000-000000000301" as ProjectId, 128);
  const firstApiResponse = page.waitForResponse(
    (response) => new URL(response.url()).pathname.startsWith("/api/"),
    { timeout: 20_000 },
  );
  await page.goto(path);
  try {
    await firstApiResponse;
    await expect(page).toHaveURL(/\/sign-in\?returnTo=/);
  } catch (error) {
    // Signed-out fixture: no credentials or private project data are present.
    throw new Error(
      JSON.stringify({
        errors,
        consoleErrors,
        failedRequests,
        apiResponses,
        visibility: await page.evaluate(() => document.visibilityState),
        screen: await page.locator("body").innerText(),
      }),
      { cause: error },
    );
  }
  expect(new URL(page.url()).searchParams.get("returnTo")).toBe(path);
});
