import { describe, expect, it } from "vitest";
import { containerSpec, type RunnerSettings } from "./container-spec.js";
import { m1Ids } from "../../../../../test/support/stand-ins/m1/ids.js";

export const runnerSettings: RunnerSettings = {
  installId: "00000000-0000-4000-8000-000000000000",
  imageRepository: "ghcr.io/intelli-collective/chainops-runner",
  cpus: 2,
  memoryMb: 4096,
  pidsLimit: 512,
};
export const run = {
  runId: m1Ids.run128,
  imageDigest: `sha256:${"a".repeat(64)}`,
  deadline: 1_800_000_000,
};

describe("run container boundary", () => {
  it("[AC-T-M1-014] fixes the complete create request, including all hardening flags", () => {
    expect(containerSpec(runnerSettings, run)).toMatchSnapshot();
  });

  it.each(["Env", "HostConfig", "Mounts", "Privileged", "User", "Image"])(
    "[AC-T-M1-014] rejects injected Docker option %s",
    (key) => {
      expect(() => containerSpec(runnerSettings, { ...run, [key]: "untrusted" })).toThrow();
    },
  );

  it("[AC-T-M1-014] rejects tags, path injection, invalid deadlines and limits", () => {
    for (const patch of [
      { runId: "../../foreign-container" },
      { imageDigest: "latest" },
      { deadline: -1 },
      { deadline: Infinity },
    ]) {
      expect(() => containerSpec(runnerSettings, { ...run, ...patch })).toThrow();
    }
    for (const patch of [{ cpus: 0 }, { memoryMb: -1 }, { pidsLimit: 1.5 }]) {
      expect(() => containerSpec({ ...runnerSettings, ...patch }, run)).toThrow();
    }
    expect(() =>
      containerSpec({ ...runnerSettings, imageRepository: "repo:latest" }, run),
    ).toThrow();
  });
});
