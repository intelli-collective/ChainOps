import { expect, test } from "@playwright/test";
import { links, type ProjectId } from "@chainops/contracts";

test("[AC-M1.4.F02] a signed-out run deep link keeps its return path at sign-in", async ({
  page,
}) => {
  const errors: string[] = [];
  const apiResponses: { path: string; status: number }[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (url.pathname.startsWith("/api/"))
      apiResponses.push({ path: url.pathname, status: response.status() });
  });
  const path = links.run("chainops-team", "019ae000-0000-7000-8000-000000000301" as ProjectId, 128);
  await page.goto(path);
  try {
    await expect(page).toHaveURL(/\/sign-in\?returnTo=/);
  } catch (error) {
    // Signed-out fixture: no credentials or private project data are present.
    throw new Error(
      JSON.stringify({ errors, apiResponses, screen: await page.locator("body").innerText() }),
      { cause: error },
    );
  }
  expect(new URL(page.url()).searchParams.get("returnTo")).toBe(path);
});
