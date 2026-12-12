import { spawn, spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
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

  it.skipIf(process.platform !== "linux" || !existsSync("/usr/bin/python3"))(
    "hides TTY input and delivers it to Docker only on stdin",
    async () => {
      const launcher = fileURLToPath(
        new URL("../../../infra/compose/scripts/seed-demo.mjs", import.meta.url),
      );
      const directory = await mkdtemp(join(tmpdir(), "demo-seed-tty-"));
      const password = `${randomBytes(24).toString("hex")}!1`;
      const expected = createHash("sha256")
        .update(password + "\n")
        .digest("hex");
      const stub = join(directory, "docker.mjs");
      try {
        await writeFile(
          join(directory, "docker"),
          '#!/bin/sh\nexec "$TEST_NODE" "$TEST_STUB" "$@"\n',
          { mode: 0o700 },
        );
        await writeFile(
          stub,
          `
        import { createHash } from "node:crypto";
        const chunks = [];
        for await (const chunk of process.stdin) chunks.push(chunk);
        const input = Buffer.concat(chunks);
        const secret = input.toString().trimEnd();
        if (!secret || [...process.argv, ...Object.values(process.env)].some(value => value.includes(secret))) {
          process.exitCode = 1;
        } else {
          console.log(createHash("sha256").update(input).digest("hex"));
        }
      `,
        );
        const output = await new Promise<string>((resolve, reject) => {
          const child = spawn(
            "/usr/bin/python3",
            [
              "-I",
              "-c",
              "import os, pty, sys; sys.exit(os.waitstatus_to_exitcode(pty.spawn(sys.argv[1:])))",
              process.execPath,
              launcher,
            ],
            {
              env: {
                PATH: directory,
                TEST_NODE: process.execPath,
                TEST_STUB: stub,
              },
              timeout: 4000,
            },
          );
          let captured = "";
          let sent = false;
          child.stdout.on("data", (chunk: Buffer) => {
            captured += chunk.toString();
            if (!sent && captured.includes("Local demo password: ")) {
              sent = true;
              child.stdin.write(password + "\n");
            }
          });
          child.on("error", reject);
          child.on("close", (status) => {
            if (status === 0) resolve(captured);
            else reject(new Error(`TTY launcher exited with status ${status}`));
          });
        });
        expect(output.includes(password)).toBe(false);
        expect(output.includes(expected)).toBe(true);
      } finally {
        await rm(directory, { recursive: true, force: true });
      }
    },
  );
});
