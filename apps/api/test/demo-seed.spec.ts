import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { PassThrough, Readable, type Writable } from "node:stream";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { loadDemoSeedConfig } from "../scripts/demo-seed/config.js";

import { runDemoSeed } from "../scripts/demo-seed/main.js";
import * as provision from "../scripts/demo-seed/provision.js";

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

describe("[#193] demo seed launcher", () => {
  const launcher = fileURLToPath(
    new URL("../../../infra/compose/scripts/seed-demo.mjs", import.meta.url),
  );

  it.each([
    ["NODE_ENV", "production"],
    ["CHAINOPS_INSTALL_PROFILE", "hosted"],
  ])("refuses %s before starting Docker", (name, value) => {
    const result = spawnSync(process.execPath, [launcher], {
      encoding: "utf8",
      env: { [name]: value },
    });
    expect(result.status).toBe(1);
    expect(result.stderr.trim()).toBe(`Invalid demo seed config: ${name}`);
    expect(result.stdout).toBe("");
  });

  it("does not accept command-line configuration or password arguments", () => {
    const result = spawnSync(process.execPath, [launcher, "--profile=local"], { encoding: "utf8" });
    expect(result.status).toBe(1);
    expect(result.stderr.trim()).toBe("The demo seed accepts no arguments.");
  });
});

describe("[R193-01] demo seed input boundary", () => {
  it.each([
    {
      name: "oversize",
      data: [Buffer.alloc(300, 97), Buffer.alloc(215, 97)],
      error: "one demo password",
    },
    { name: "invalid UTF-8", data: [Buffer.from([0xc3, 0x28])], error: "UTF-8" },
    {
      name: "embedded newline",
      data: [Buffer.from("first\nsecond\n")],
      error: "one demo password",
    },
    { name: "embedded NUL", data: [Buffer.from([97, 0, 98, 10])], error: "one demo password" },
  ])("refuses $name before provisioning", async ({ data, error }) => {
    const seed = vi.spyOn(provision, "seedDemoDatabase").mockResolvedValue("seeded");
    try {
      await expect(runDemoSeed(local, Readable.from(data))).rejects.toThrow(error);
      expect(seed).not.toHaveBeenCalled();
    } finally {
      seed.mockRestore();
    }
  });

  it.each([
    { NODE_ENV: "production" },
    { CHAINOPS_INSTALL_PROFILE: "hosted" },
    { DATABASE_URL: undefined },
  ])("refuses configuration before consuming stdin or connecting", async (override) => {
    const input: AsyncIterable<Buffer> = {
      [Symbol.asyncIterator]() {
        throw new Error("stdin should stay unread");
      },
    };
    const seed = vi.spyOn(provision, "seedDemoDatabase").mockResolvedValue("seeded");
    try {
      await expect(runDemoSeed({ ...local, ...override }, input)).rejects.toThrow(
        "Invalid demo seed config",
      );
      expect(seed).not.toHaveBeenCalled();
    } finally {
      seed.mockRestore();
    }
  });

  it("uses the hidden terminal prompt and keeps input out of its output", async () => {
    const launcher = new URL("../../../infra/compose/scripts/seed-demo.mjs", import.meta.url);
    const { readHiddenPassword } = (await import(launcher.href)) as {
      readHiddenPassword: (input: Readable, notice: Writable) => Promise<string>;
    };
    const rawModes: boolean[] = [];
    const input = Object.assign(new PassThrough(), {
      isTTY: true,
      setRawMode(on: boolean) {
        rawModes.push(on);
      },
    });
    const notice = new PassThrough();
    let visible = "";
    notice.on("data", (chunk: Buffer) => {
      visible += chunk.toString();
    });
    const password = `${randomBytes(24).toString("hex")}!1`;

    const answer = readHiddenPassword(input, notice);
    expect(visible).toBe("Local demo password: ");
    input.write(password + "\r");
    expect((await answer) === password).toBe(true);
    expect(visible.includes(password)).toBe(false);
    expect(visible).toBe("Local demo password: \n");
    expect(rawModes).toEqual([true, false]);
    input.destroy();
    notice.destroy();
  });
});
