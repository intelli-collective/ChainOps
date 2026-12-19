import { describe, expect, it } from "vitest";
import {
  killExecSpec,
  slitherExecSpec,
  slitherOutputCleanupSpec,
  slitherVersionExecSpec,
  stageExecSpec,
  workspaceRealpathExecSpec,
} from "./exec-spec.js";

const input = { command: "npm ci", rootDirectory: "./app", env: { API_URL: "https://x.test" } };

describe("exec-create builder", () => {
  it("[ADR-015 r5.1] is a fixed shape that never asks for privileges or another user", () => {
    expect(stageExecSpec(input)).toMatchInlineSnapshot(`
      {
        "AttachStderr": true,
        "AttachStdin": false,
        "AttachStdout": true,
        "Cmd": [
          "/usr/local/bin/chainops-stage",
          "/bin/sh",
          "-c",
          "npm ci",
        ],
        "Env": [
          "API_URL=https://x.test",
          "npm_config_cache=/workspace/.npm",
        ],
        "Privileged": false,
        "Tty": false,
        "User": "runner",
        "WorkingDir": "/workspace/app",
      }
    `);
    expect(killExecSpec()).toMatchInlineSnapshot(`
      {
        "AttachStderr": true,
        "AttachStdin": false,
        "AttachStdout": true,
        "Cmd": [
          "/bin/sh",
          "-c",
          "kill -KILL -1",
        ],
        "Env": [],
        "Privileged": false,
        "Tty": false,
        "User": "runner",
        "WorkingDir": "/",
      }
    `);
  });

  it.each([
    ["an extra field", { ...input, Privileged: true }],
    ["a root directory outside the workspace", { ...input, rootDirectory: "../etc" }],
    ["an absolute root directory", { ...input, rootDirectory: "/etc" }],
    ["a command with a new line", { ...input, command: "a\nb" }],
    ["an empty command", { ...input, command: "" }],
    ["a variable that moves HOME", { ...input, env: { HOME: "/workspace" } }],
    ["a variable that preloads a library", { ...input, env: { LD_PRELOAD: "x.so" } }],
    ["a variable that changes Python", { ...input, env: { PYTHONPATH: "." } }],
    ["a variable name with =", { ...input, env: { "A=B": "c" } }],
  ])("refuses %s", (_label, bad) => {
    expect(() => stageExecSpec(bad)).toThrowError("Invalid stage command");
  });

  describe("Slither", () => {
    const slither = { rootDirectory: "./app", jsonOutPath: ".chainops-slither-1.json" };

    it("[ADR-015 r2.3] is a fixed argv with no shell, no env and the runner user", () => {
      expect(slitherExecSpec(slither)).toMatchInlineSnapshot(`
        {
          "AttachStderr": true,
          "AttachStdin": false,
          "AttachStdout": true,
          "Cmd": [
            "/usr/local/bin/chainops-stage",
            "slither",
            ".",
            "--hardhat-ignore-compile",
            "--config-file",
            "/dev/null",
            "--show-ignored-findings",
            "--fail-pedantic",
            "--compile-force-framework",
            "hardhat",
            "--json-types",
            "detectors,console",
            "--json",
            "/workspace/.chainops-slither-1.json",
          ],
          "Env": [],
          "Privileged": false,
          "Tty": false,
          "User": "runner",
          "WorkingDir": "/workspace/app",
        }
      `);
      expect(slitherOutputCleanupSpec(slither)).toMatchInlineSnapshot(`
        {
          "AttachStderr": true,
          "AttachStdin": false,
          "AttachStdout": true,
          "Cmd": [
            "/bin/rm",
            "-f",
            "--",
            "/workspace/.chainops-slither-1.json",
          ],
          "Env": [],
          "Privileged": false,
          "Tty": false,
          "User": "runner",
          "WorkingDir": "/",
        }
      `);
      expect(slitherVersionExecSpec()).toMatchInlineSnapshot(`
        {
          "AttachStderr": true,
          "AttachStdin": false,
          "AttachStdout": true,
          "Cmd": [
            "/usr/local/bin/chainops-verify-cache",
            "slither",
            "--version",
          ],
          "Env": [],
          "Privileged": false,
          "Tty": false,
          "User": "runner",
          "WorkingDir": "/",
        }
      `);
    });

    it.each([
      [".", "."],
      ["./", "."],
      ["app", "app"],
      ["./app/", "app"],
      ["packages/c", "packages/c"],
    ])(
      "[T-23] root directory %j runs from /workspace/%j with the target `.`",
      (rootDirectory, directory) => {
        const spec = slitherExecSpec({ rootDirectory, jsonOutPath: "o.json" });
        expect(spec.WorkingDir).toBe(directory === "." ? "/workspace" : `/workspace/${directory}`);
        expect(spec.Cmd[2]).toBe(".");
        expect(spec.Cmd.at(-1)).toBe("/workspace/o.json");
      },
    );

    it("[ADR-015 r11] prints the real path with no shell", () => {
      expect(workspaceRealpathExecSpec("/workspace/app/out.json").Cmd).toEqual([
        "/usr/bin/realpath",
        "-e",
        "--",
        "/workspace/app/out.json",
      ]);
      for (const bad of [
        "/etc/passwd",
        "/workspace/../etc",
        "/workspace",
        "workspace/a",
        "/workspace/a b",
      ]) {
        expect(() => workspaceRealpathExecSpec(bad)).toThrow("Invalid workspace path");
      }
    });

    it.each([
      ["an extra field", { ...slither, flags: ["--config-file", "x"] }],
      ["an output path with a folder", { ...slither, jsonOutPath: "a/b.json" }],
      ["an output path that climbs", { ...slither, jsonOutPath: "../b.json" }],
      ["an absolute output path", { ...slither, jsonOutPath: "/etc/b.json" }],
      ["an output that is not json", { ...slither, jsonOutPath: "out.txt" }],
      ["an output that starts like a flag", { ...slither, jsonOutPath: "--x.json" }],
      ["a root directory outside the workspace", { ...slither, rootDirectory: "../etc" }],
    ])("[ADR-015 r5.1] refuses %s", (_name, value) => {
      expect(() => slitherExecSpec(value)).toThrow("Invalid Slither command");
      expect(() => slitherOutputCleanupSpec(value)).toThrow("Invalid Slither command");
    });
  });
});
