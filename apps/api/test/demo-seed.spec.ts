import { describe, expect, it } from "vitest";
import { loadDemoSeedConfig } from "../scripts/demo-seed/config.js";

const local = {
  NODE_ENV: "development",
  CHAINOPS_INSTALL_PROFILE: "local",
  DB_PROFILE: "standard",
  DATABASE_URL: "postgresql://chainops_app:placeholder@postgres:5432/chainops",
};

describe("[S-02] demo seed configuration", () => {
  it("accepts the standard local Compose database target", () => {
    expect(loadDemoSeedConfig(local)).toEqual({ databaseUrl: local.DATABASE_URL });
  });

  it.each([
    ["NODE_ENV", "production"],
    ["NODE_ENV", "test"],
    ["NODE_ENV", undefined],
    ["NODE_ENV", ""],
    ["NODE_ENV", "invalid"],
    ["CHAINOPS_INSTALL_PROFILE", "hosted"],
    ["CHAINOPS_INSTALL_PROFILE", undefined],
    ["CHAINOPS_INSTALL_PROFILE", "invalid"],
    ["DB_PROFILE", "neon"],
    ["DB_PROFILE", undefined],
    ["CHAINOPS_SIGNUP_MODE", "closed"],
    ["CHAINOPS_SIGNUP_MODE", "invite"],
    ["CHAINOPS_SIGNUP_MODE", "invalid"],
    ["CHAINOPS_EMAIL_VERIFICATION", "required"],
  ])("[#193] refuses an unsafe or invalid %s (%s)", (name, value) => {
    expect(() => loadDemoSeedConfig({ ...local, [name]: value })).toThrow(name);
  });

  it.each([
    undefined,
    "invalid",
    "postgresql://chainops_app:placeholder@other.example/chainops",
    "postgresql://chainops_app:placeholder@postgres:5433/chainops",
    "postgresql://chainops_app:placeholder@postgres/other",
    "postgresql://chainops_migrator:placeholder@postgres/chainops",
    "postgresql://chainops_app:placeholder@postgres/chainops?host=other.example",
    "postgresql://chainops_app:placeholder@postgres/chainops?",
    "postgresql://chainops_app:placeholder@postgres/chainops#",
    "postgresql://chainops_app@postgres/chainops",
  ])("refuses database target case %# and redacts the URL", (databaseUrl) => {
    expect(() => loadDemoSeedConfig({ ...local, DATABASE_URL: databaseUrl })).toThrow(
      /^Invalid demo seed config: DATABASE_URL$/,
    );
  });
});
