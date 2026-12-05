import { describe, expect, it } from "vitest";
import { migrate } from "./migrate.js";

describe("migrate entry point", () => {
  it("[DB-37] requires a migrator connection", async () => {
    await expect(migrate("")).rejects.toThrow("DATABASE_MIGRATOR_URL is required");
  });
});
