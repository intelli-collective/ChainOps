import { describe, expect, it } from "vitest";
import { fx } from "./index.js";

const uuidV7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const users = Object.values(fx.user);
const { chainOpsTeam } = fx.org;
const { chainVault } = fx.project;

describe("shared fixtures", () => {
  it("[TST-06] uses fixed, unique UUIDv7 IDs", () => {
    const ids = [...users.map((user) => user.id), chainOpsTeam.id, chainVault.id];
    for (const id of ids) expect(id).toMatch(uuidV7);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("[TST-06] links the project and its members to the organization", () => {
    const orgMembers = new Set(chainOpsTeam.members.map((member) => member.userId));
    expect(chainVault.organizationId).toBe(chainOpsTeam.id);
    for (const member of chainVault.members) expect(orgMembers.has(member.userId)).toBe(true);
    for (const id of chainVault.runApproverUserIds) {
      expect(chainVault.members.find((member) => member.userId === id)?.role).toBe("developer");
    }
  });

  it("[TST-07] contains no URLs, keys or tokens", () => {
    const text = JSON.stringify(fx);
    expect(text).not.toMatch(/https?:\/\/|0x[0-9a-f]{64}|ghp_|sk-/i);
    for (const user of users) expect(user.email).toMatch(/@chainops\.example$/);
  });
});
