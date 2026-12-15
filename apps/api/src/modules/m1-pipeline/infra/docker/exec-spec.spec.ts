import { describe, expect, it } from "vitest";
import { killExecSpec, stageExecSpec } from "./exec-spec.js";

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
});
