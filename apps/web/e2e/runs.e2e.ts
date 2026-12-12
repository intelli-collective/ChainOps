import { expect, test } from "@playwright/test";
import { links, type ProjectId } from "@chainops/contracts";

test("[AC-M1.4.F02] a signed-out run deep link keeps its return path at sign-in", async ({
  page,
}) => {
  const path = links.run("chainops-team", "019ae000-0000-7000-8000-000000000301" as ProjectId, 128);
  await page.goto(path);
  await expect(page).toHaveURL(/\/sign-in\?returnTo=/);
  expect(new URL(page.url()).searchParams.get("returnTo")).toBe(path);
});
