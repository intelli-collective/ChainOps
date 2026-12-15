// The only request bodies and the only network name rule for the Build network (ADR-015 rules
// 7.2-7.4). The name comes from configuration, so it is checked here and again against the
// network's own labels before any container is connected to it.
import { z } from "zod";
import { NonRetryableJobError } from "../../../../platform/errors/platform.error.js";

/** A network must carry this label to be used as the Build network. */
export const BUILD_NETWORK_LABEL = "chainops.role";
export const BUILD_NETWORK_ROLE = "build-egress";

// Names that would put repository code next to the platform: Docker's own networks, the runner
// control network and any Compose default network (which holds the api, worker and database).
const reserved = /^(?:none|host|bridge|default|ingress|.*runner-control.*|.*_default)$/;
const nameSchema = z
  .string()
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,127}$/)
  .refine((name) => !reserved.test(name));

export function buildNetworkName(name: unknown): string {
  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) {
    throw new NonRetryableJobError("PLATFORM_VALIDATION_FAILED", "Invalid Build network name");
  }
  return parsed.data;
}

const idSchema = z.string().regex(/^[0-9a-f]{64}$/);

/**
 * `POST /networks/create`: a plain bridge. Containers on it cannot reach each other, and the
 * label is what `attachBuildNetwork` checks. Reaching the host and the LAN from it is #73.
 */
export function createNetworkBody(name: string) {
  return {
    Name: buildNetworkName(name),
    Driver: "bridge",
    Internal: false,
    Attachable: false,
    Labels: { [BUILD_NETWORK_LABEL]: BUILD_NETWORK_ROLE },
    Options: { "com.docker.network.bridge.enable_icc": "false" },
  };
}

/** `POST /networks/{id}/connect`: the container only, with no address, alias or endpoint config. */
export function connectBody(containerId: string) {
  return { Container: idSchema.parse(containerId) };
}

/** `POST /networks/{id}/disconnect`. */
export function disconnectBody(containerId: string) {
  return { Container: idSchema.parse(containerId), Force: false };
}
