import { describe, expect, it, vi } from "vitest";
import { migrate } from "./migrate.js";

describe("migrate entry point", () => {
  it("reports that there is nothing to migrate yet", () => {
    const log = vi.fn();

    migrate(log);

    expect(log).toHaveBeenCalledWith(expect.stringContaining("stub"));
  });
});
