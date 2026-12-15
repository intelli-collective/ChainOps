import { describe, expect, it } from "vitest";
import { DEFAULT_GAS_CAP, exceedsGasCap, withGasBuffer } from "./gas-cap.js";

describe("gas cap", () => {
  it("[AC-#212-03] adds a 20% buffer to the estimate, rounding up", () => {
    expect(withGasBuffer(1_000_000n)).toBe(1_200_000n);
    expect(withGasBuffer(1n)).toBe(2n);
  });

  it("[AC-#212-03] allows a buffered estimate equal to the cap and refuses one above it", () => {
    const atCap = (DEFAULT_GAS_CAP * 10n) / 12n;
    expect(exceedsGasCap(atCap)).toBe(false);
    expect(exceedsGasCap(atCap + 1n)).toBe(true);
  });
});
