import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { PassThrough, Readable, type Writable } from "node:stream";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { loadDemoSeedConfig } from "../scripts/demo-seed/config.js";
import { demoSeedExtensions } from "../scripts/demo-seed/extensions.js";

import { runDemoSeed } from "../scripts/demo-seed/main.js";
import * as provision from "../scripts/demo-seed/provision.js";
import { demoRunsStep } from "./support/m1/demo-runs.js";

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

  it.each([false, true])("[R193-08][C-05] keeps credentials on stdin (advance=%s)", (advance) => {
    const password = `${randomBytes(24).toString("hex")}!1`;
    const credential = password + "\n";
    const docker = `
      import { createHash } from "node:crypto";
      const chunks = [];
      for await (const chunk of process.stdin) chunks.push(chunk);
      const input = Buffer.concat(chunks);
      const secret = input.toString().replace(/\\n$/, "");
      console.log(JSON.stringify({
        digest: createHash("sha256").update(input).digest("hex"),
        argvLeak: process.argv.slice(1).some(arg => arg.includes(secret)),
        envLeak: Object.values(process.env).some(value => value.includes(secret)),
        advance: process.argv.includes("CHAINOPS_DEMO_RUN_ACTION=advance"),
      }));
    `;
    // Enter the prompt path without a subprocess PTY. Replace only the Docker
    // executable, preserving the real launcher's arguments, env and stdio.
    const preload = `
      import childProcess from "node:child_process";
      import { syncBuiltinESMExports } from "node:module";
      Object.defineProperty(process.stdin, "isTTY", { value: true });
      const spawn = childProcess.spawn;
      childProcess.spawn = (command, args, options) => {
        if (command !== "docker") throw new Error("Expected Docker");
        return spawn(process.execPath, ["--input-type=module", "-e", ${JSON.stringify(docker)}, "--", ...args], options);
      };
      syncBuiltinESMExports();
    `;
    const result = spawnSync(
      process.execPath,
      [
        "--import",
        `data:text/javascript,${encodeURIComponent(preload)}`,
        launcher,
        ...(advance ? ["--advance-run"] : []),
      ],
      { encoding: "utf8", env: {}, input: credential, timeout: 5000 },
    );

    expect(result.status).toBe(0);
    expect(result.stdout.includes(password) || result.stderr.includes(password)).toBe(false);
    expect(result.stderr).toBe("Local demo password: \n");
    const received = JSON.parse(result.stdout) as {
      digest: string;
      argvLeak: boolean;
      envLeak: boolean;
      advance: boolean;
    };
    expect(received.digest).toBe(createHash("sha256").update(credential).digest("hex"));
    expect(received.argvLeak, "Credential appeared in Docker argv").toBe(false);
    expect(received.envLeak, "Credential appeared in Docker environment").toBe(false);
    expect(received.advance).toBe(advance);
  });

  it("does not accept command-line configuration or password arguments", () => {
    const result = spawnSync(process.execPath, [launcher, "--profile=local"], { encoding: "utf8" });
    expect(result.status).toBe(1);
    expect(result.stderr.trim()).toBe("Invalid demo seed arguments.");
  });
});

describe("[R193-01] demo seed input boundary", () => {
  it.each(["", "advance"])(
    "[C-05] registers the run fixture and requested action (%s)",
    async (action) => {
      const password = `${randomBytes(24).toString("hex")}!1`;
      const seed = vi.spyOn(provision, "seedDemoDatabase").mockResolvedValue("seeded");
      try {
        expect(
          await runDemoSeed(
            { ...local, CHAINOPS_DEMO_RUN_ACTION: action },
            Readable.from([Buffer.from(password + "\n")]),
          ),
        ).toBe("seeded");
        const steps = seed.mock.calls[0]?.[2];
        expect(steps?.[0] === demoRunsStep).toBe(true);
        expect(steps?.length).toBe(demoSeedExtensions.length + (action === "advance" ? 1 : 0));
      } finally {
        seed.mockRestore();
      }
    },
  );
  it("[C-05] refuses an unknown advance action before reading a password", async () => {
    const input: AsyncIterable<Buffer> = {
      [Symbol.asyncIterator]() {
        throw new Error("Input must not be consumed");
      },
    };
    await expect(
      runDemoSeed({ ...local, CHAINOPS_DEMO_RUN_ACTION: "reset" }, input),
    ).rejects.toThrow("Invalid demo run action");
  });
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
