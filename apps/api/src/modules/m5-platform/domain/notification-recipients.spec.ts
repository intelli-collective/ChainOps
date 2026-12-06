// Recipient rules for the 8 notification types (ADR-028 rules 5.2, 6, 7; Jobs-and-Events §4).
// Pure function: the handler loads the member facts, this decides who gets a row.
import type { NotificationType, UserId } from "@chainops/contracts";
import { describe, expect, it } from "vitest";
import {
  resolveRecipients,
  type RecipientFacts,
  type RecipientHintsInput,
} from "./notification-recipients.js";

const id = (n: number) =>
  `019ae000-0000-7000-8000-0000000000${n.toString().padStart(2, "0")}` as UserId;
const pm = id(1);
const pm2 = id(2);
const dev = id(3);
const approverDev = id(4);
const author = id(5);
const removed = id(9);

/** ChainVault-like project: two PMs, two developers (one on the approver list), the run author. */
const facts = (overrides: Partial<RecipientFacts> = {}): RecipientFacts => ({
  projectManagerIds: [pm, pm2],
  developerIds: [dev, approverDev, author],
  approverDeveloperIds: [approverDev],
  allowSelfApproval: false,
  ...overrides,
});

const resolve = (
  type: NotificationType,
  hints: RecipientHintsInput = {},
  f: RecipientFacts = facts(),
) => [...resolveRecipients(type, hints, f)].sort();

describe("resolveRecipients", () => {
  it("[T-M5-010-AC3] run.failed reaches the run's author while they are a member", () => {
    expect(resolve("run.failed", { authorUserId: author })).toEqual([author]);
  });

  it("[T-M5-010-AC2] run.failed reaches nobody when the author was removed or is unmatched", () => {
    expect(resolve("run.failed", { authorUserId: removed })).toEqual([]);
    expect(resolve("run.failed", { authorUserId: null })).toEqual([]);
    expect(resolve("run.failed", {})).toEqual([]);
  });

  it("[T-M5-010-AC3] run.awaiting_approval reaches PMs and listed developers only", () => {
    expect(resolve("run.awaiting_approval", { authorUserId: dev })).toEqual(
      [pm, pm2, approverDev].sort(),
    );
  });

  it("[T-M5-010-AC3] run.awaiting_approval leaves out the starter when self-approval is off", () => {
    expect(resolve("run.awaiting_approval", { authorUserId: pm })).toEqual(
      [pm2, approverDev].sort(),
    );
    expect(resolve("run.awaiting_approval", { authorUserId: approverDev })).toEqual(
      [pm, pm2].sort(),
    );
  });

  it("[T-M5-010-AC3] run.awaiting_approval keeps the starter when self-approval is on", () => {
    const on = facts({ allowSelfApproval: true });
    expect(resolve("run.awaiting_approval", { authorUserId: pm }, on)).toEqual(
      [pm, pm2, approverDev].sort(),
    );
  });

  it.each(["run.approved", "run.rejected"] as const)(
    "[T-M5-010-AC3] %s reaches the run's author, not the decider",
    (type) => {
      expect(resolve(type, { authorUserId: author, actorUserId: pm })).toEqual([author]);
    },
  );

  it.each(["run.approved", "run.rejected"] as const)(
    "[T-M5-010-AC2] %s reaches nobody when the author was removed",
    (type) => {
      expect(resolve(type, { authorUserId: removed, actorUserId: pm })).toEqual([]);
    },
  );

  it("[T-M5-010-AC3] wallet.balance_low reaches the PMs only", () => {
    expect(resolve("wallet.balance_low", { actorUserId: dev })).toEqual([pm, pm2].sort());
  });

  it.each(["deployment.confirmed", "deployment.failed"] as const)(
    "[T-M5-010-AC3] %s reaches the deployer and the PMs",
    (type) => {
      expect(resolve(type, { deployerUserId: dev })).toEqual([pm, pm2, dev].sort());
    },
  );

  it.each(["deployment.confirmed", "deployment.failed"] as const)(
    "[T-M5-010-AC3] %s gives a deployer who is also a PM one row",
    (type) => {
      const recipients = [...resolveRecipients(type, { deployerUserId: pm }, facts())];
      expect(recipients.filter((user) => user === pm)).toHaveLength(1);
      expect([...recipients].sort()).toEqual([pm, pm2].sort());
    },
  );

  it.each(["deployment.confirmed", "deployment.failed"] as const)(
    "[T-M5-010-AC2] %s skips a removed deployer but still reaches the PMs",
    (type) => {
      expect(resolve(type, { deployerUserId: removed })).toEqual([pm, pm2].sort());
    },
  );

  it("[T-M5-010-AC3] alert.triggered reaches the rule-named members", () => {
    expect(resolve("alert.triggered", { namedRecipientUserIds: [dev, pm2] })).toEqual(
      [dev, pm2].sort(),
    );
  });

  it("[T-M5-010-AC2] alert.triggered drops named users who are no longer members", () => {
    expect(resolve("alert.triggered", { namedRecipientUserIds: [dev, removed] })).toEqual([dev]);
  });

  it("[T-M5-010-AC3] alert.triggered falls back to PMs and developers when no rule names anyone", () => {
    const everyone = [pm, pm2, dev, approverDev, author].sort();
    expect(resolve("alert.triggered", {})).toEqual(everyone);
    expect(resolve("alert.triggered", { namedRecipientUserIds: [] })).toEqual(everyone);
  });

  it("[T-M5-010-AC2] alert.triggered falls back when every named user was removed", () => {
    // ASSUMPTION: "rule-named members, else PMs + Developers" (ADR-028 r7) treats a list with no
    // current member as no list, so an alert is never dropped silently. If the owner prefers
    // "nobody", change this case and the fallback in notification-recipients.ts.
    expect(resolve("alert.triggered", { namedRecipientUserIds: [removed] })).toEqual(
      [pm, pm2, dev, approverDev, author].sort(),
    );
  });

  it("[T-M5-010-AC2] never returns a user who is not a current member", () => {
    const outsiders = [removed, id(10)];
    for (const type of [
      "run.failed",
      "run.awaiting_approval",
      "run.approved",
      "run.rejected",
      "wallet.balance_low",
      "deployment.confirmed",
      "deployment.failed",
      "alert.triggered",
    ] as const) {
      const recipients = resolve(type, {
        authorUserId: outsiders[0] as UserId,
        deployerUserId: outsiders[1] as UserId,
        namedRecipientUserIds: outsiders,
      });
      expect(recipients.filter((user) => outsiders.includes(user))).toEqual([]);
    }
  });
});
