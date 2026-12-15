import { expect, it } from "vitest";
import { createAlertRuleBody } from "../http/alert-rules.schema.js";
import { alertRuleEvents } from "./alert-rules.js";

const input = {
  name: "Deposits",
  type: "event",
  severity: "warning",
  registryEntryId: "019ae000-0000-7000-8000-000000000901",
  eventSignature: "Deposited(address,uint256)",
  threshold: "500",
  windowMinutes: 60,
  enabled: true,
  recipientEmails: [],
};
it("[AC-M3.6.F01-01] accepts the approved Event volume rule and preserves exact decimal counts", () => {
  const parsed = createAlertRuleBody.parse({ ...input, threshold: "9007199254740993" });
  expect(parsed.threshold).toBe("9007199254740993");
});
it("[AC-M3.6.F01-02] accepts only the approved rule type and confirmed severity values", () => {
  for (const severity of ["critical", "warning", "info"])
    expect(createAlertRuleBody.safeParse({ ...input, severity }).success).toBe(true);
  expect(createAlertRuleBody.safeParse({ ...input, severity: "high" }).success).toBe(false);
  expect(createAlertRuleBody.safeParse({ ...input, type: "infrastructure" }).success).toBe(false);
});
it.each([
  { threshold: "-1" },
  { threshold: "1e3" },
  { threshold: "" },
  { threshold: "1.5" },
  { threshold: 5 },
  { threshold: "9223372036854775808" },
  { windowMinutes: 0 },
  { windowMinutes: 1.5 },
  { type: "transaction" },
  { type: "infrastructure" },
  { severity: "high" },
  { name: " " },
  { registryEntryId: "not-an-id" },
  { recipientEmails: ["not-an-email"] },
  { extra: "unknown" },
])("[AC-M3.6.F01-01] refuses invalid parameters: %j", (change) => {
  expect(createAlertRuleBody.safeParse({ ...input, ...change }).success).toBe(false);
});
it("[AC-M3.6.F02-01] ABI events retain overloads and tuple-array signatures, excluding anonymous logs", () => {
  expect(
    alertRuleEvents([
      { type: "event", name: "Deposit", inputs: [{ name: "amount", type: "uint" }] },
      { type: "event", name: "Deposit", inputs: [{ name: "from", type: "address" }] },
      {
        type: "event",
        name: "Batch",
        inputs: [{ name: "items", type: "tuple[]", components: [{ name: "id", type: "uint256" }] }],
      },
      { type: "event", name: "Private", anonymous: true },
      { type: "function", name: "deposit" },
    ]),
  ).toEqual(["Batch((uint256)[])", "Deposit(address)", "Deposit(uint256)"]);
});
