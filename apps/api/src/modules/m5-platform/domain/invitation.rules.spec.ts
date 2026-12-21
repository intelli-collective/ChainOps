import { describe, expect, it } from "vitest";
import {
  displayStatus,
  INVITATION_LIFETIME_DAYS,
  invitationExpiry,
  invitationRefusal,
  isPlausibleEmail,
} from "./invitation.rules.js";

const now = new Date("2026-12-15T10:00:00.000Z");

describe("invitation lifetime (ADR-027 rule 2.2)", () => {
  it("[#167] expires 7 days after the given time", () => {
    expect(INVITATION_LIFETIME_DAYS).toBe(7);
    expect(invitationExpiry(now).toISOString()).toBe("2026-12-22T10:00:00.000Z");
  });
});

describe("displayStatus", () => {
  const live = new Date("2026-12-20T10:00:00.000Z");

  it("[#167] keeps pending while the expiry is in the future", () => {
    expect(displayStatus({ status: "pending", expiresAt: live }, now)).toBe("pending");
  });

  it("[#167] derives expired from a pending invitation past its expiry", () => {
    expect(displayStatus({ status: "pending", expiresAt: now }, now)).toBe("expired");
    expect(displayStatus({ status: "pending", expiresAt: new Date(0) }, now)).toBe("expired");
  });

  it("[#167] never turns accepted or revoked into expired", () => {
    expect(displayStatus({ status: "accepted", expiresAt: new Date(0) }, now)).toBe("accepted");
    expect(displayStatus({ status: "revoked", expiresAt: new Date(0) }, now)).toBe("revoked");
  });
});

describe("isPlausibleEmail", () => {
  it.each(["a@b.co", "first.last@sub.example.test", "x+tag@example.test"])("accepts %s", (v) => {
    expect(isPlausibleEmail(v)).toBe(true);
  });

  it.each(["", "plain", "a@b", "@b.co", "a@@b.co", "a b@c.co", "a@b..co", "a@.co", "a@b.co."])(
    "refuses %j",
    (v) => {
      expect(isPlausibleEmail(v)).toBe(false);
    },
  );

  it("refuses an address over 254 characters", () => {
    expect(isPlausibleEmail(`${"a".repeat(250)}@b.co`)).toBe(false);
  });
});

describe("invitationRefusal (ADR-019 rule 9.4, ADR-027 rule 2)", () => {
  const live = new Date("2026-12-20T10:00:00.000Z");
  const pending = { status: "pending", expiresAt: live };
  const token = { voidedAt: null };

  it("[#187] a pending invitation with a live token can be used", () => {
    expect(invitationRefusal(pending, token, now)).toBeUndefined();
  });

  it("[#187] names why a link cannot be used", () => {
    expect(invitationRefusal({ ...pending, status: "accepted" }, { voidedAt: now }, now)).toBe(
      "M5_INVITATION_ALREADY_ACCEPTED",
    );
    expect(invitationRefusal({ ...pending, status: "revoked" }, { voidedAt: now }, now)).toBe(
      "M5_INVITATION_REVOKED",
    );
    // A resend voids the old link while the invitation stays pending.
    expect(invitationRefusal(pending, { voidedAt: now }, now)).toBe("M5_INVITATION_REVOKED");
    expect(invitationRefusal({ ...pending, expiresAt: now }, token, now)).toBe(
      "M5_INVITATION_EXPIRED",
    );
  });
});
