import { describe, expect, it } from "vitest";
import {
  buildNetworkName,
  connectBody,
  createNetworkBody,
  disconnectBody,
} from "./network-spec.js";

const id = "a".repeat(64);

describe("Build network requests", () => {
  it("[ADR-015 r7.4] the request bodies carry the container and nothing else", () => {
    expect(connectBody(id)).toEqual({ Container: id });
    expect(disconnectBody(id)).toEqual({ Container: id, Force: false });
    expect(() => connectBody("../../etc")).toThrow();
  });

  it("[ADR-015 r7.2] creates a labelled bridge with no traffic between containers", () => {
    expect(createNetworkBody("chainops-build-egress")).toMatchInlineSnapshot(`
      {
        "Attachable": false,
        "Driver": "bridge",
        "Internal": false,
        "Labels": {
          "chainops.role": "build-egress",
        },
        "Name": "chainops-build-egress",
        "Options": {
          "com.docker.network.bridge.enable_icc": "false",
        },
      }
    `);
    expect(() => createNetworkBody("bridge")).toThrow();
  });

  it("[ADR-015 r7.4] refuses the platform's networks and unsafe names", () => {
    for (const name of [
      "none",
      "host",
      "bridge",
      "chainops_default",
      "chainops-runner-control",
      "a/b",
      "-x",
      "",
      "a".repeat(129),
      undefined,
    ]) {
      expect(() => buildNetworkName(name), String(name)).toThrow();
    }
    expect(buildNetworkName("chainops-build-egress")).toBe("chainops-build-egress");
  });
});
