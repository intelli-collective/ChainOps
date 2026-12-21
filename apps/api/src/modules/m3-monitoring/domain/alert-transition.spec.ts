import type { AlertState } from "@chainops/contracts";
import { describe, expect, it } from "vitest";
import { alertTransition, allowedAlertCommands, type AlertCommand } from "./alert-transition.js";

describe("alert transitions (ADR-023 r7.1)", () => {
  it.each([
    ["open", "acknowledge", "acknowledged"],
    ["open", "resolve", "resolved"],
    ["acknowledged", "resolve", "resolved"],
    ["resolved", "reopen", "open"],
  ] as const)("[AC-M3.7.F03-02] %s --%s--> %s is allowed", (from, command, to) =>
    expect(alertTransition(from, command)).toBe(to),
  );
  it.each([
    ["open", "reopen"],
    ["acknowledged", "acknowledge"],
    ["acknowledged", "reopen"],
    ["resolved", "acknowledge"],
    ["resolved", "resolve"],
  ] as const)("[AC-M3.7.F03-02] %s --%s--> is refused", (from, command) =>
    expect(alertTransition(from, command)).toBeNull(),
  );
  it("[AC-M3.7.F03-01] acknowledging never resolves the alert", () =>
    expect(alertTransition("open", "acknowledge")).not.toBe("resolved"));
  it("[AC-M3.7.F03-02] reopen goes back to open, never to acknowledged (GAP-M3-002)", () =>
    expect(alertTransition("resolved", "reopen")).toBe("open"));
  it.each([
    ["open", ["acknowledge", "resolve"]],
    ["acknowledged", ["resolve"]],
    ["resolved", ["reopen"]],
  ] as [AlertState, AlertCommand[]][])("[AC-M3.7.F03-02] %s offers %j", (state, commands) =>
    expect(allowedAlertCommands(state)).toEqual(commands),
  );
});
