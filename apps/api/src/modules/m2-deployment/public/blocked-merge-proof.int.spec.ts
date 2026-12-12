import { expect, it } from "vitest";

// Throwaway proof for S-04 (#297). Never merge this file.
it("[S-04] fails on purpose so the merge is blocked", () => {
  expect("merge").toBe("blocked");
});
