// What the Artifacts tab reads and how it shows it (M1.5.F01, Figma 6290:40949).
import { type ArtifactKind, ARTIFACT_KIND_VALUES, type IsoUtcString } from "@chainops/contracts";

export type ArtifactIntegrity = "verified" | "failed";

/** Mirrors `GET /projects/{projectId}/runs/{runNumber}/artifacts`; OpenAPI omits its response body. */
export type ArtifactItem = {
  readonly artifactId: string;
  readonly runId: string;
  readonly contractName: string;
  readonly sourcePath: string;
  readonly kind: ArtifactKind;
  readonly sha256: string;
  readonly sizeBytes: number;
  readonly compilerVersion: string;
  readonly createdAt: IsoUtcString;
  readonly integrity: ArtifactIntegrity;
};
export type RunArtifacts = {
  readonly runNumber: number;
  readonly items: readonly ArtifactItem[];
};

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === "string" && value !== "";

function item(value: unknown): value is ArtifactItem {
  return (
    record(value) &&
    text(value["artifactId"]) &&
    text(value["runId"]) &&
    text(value["contractName"]) &&
    text(value["sourcePath"]) &&
    typeof value["kind"] === "string" &&
    (ARTIFACT_KIND_VALUES as readonly string[]).includes(value["kind"]) &&
    typeof value["sha256"] === "string" &&
    /^[0-9a-f]{64}$/.test(value["sha256"]) &&
    typeof value["sizeBytes"] === "number" &&
    Number.isSafeInteger(value["sizeBytes"]) &&
    text(value["compilerVersion"]) &&
    typeof value["createdAt"] === "string" &&
    Number.isFinite(Date.parse(value["createdAt"])) &&
    (value["integrity"] === "verified" || value["integrity"] === "failed")
  );
}

export function parseRunArtifacts(value: unknown): RunArtifacts {
  if (
    !record(value) ||
    !Number.isSafeInteger(value["runNumber"]) ||
    !Array.isArray(value["items"]) ||
    !value["items"].every(item)
  ) {
    throw new Error("Unreadable artifacts response");
  }
  return value as RunArtifacts;
}

export const kindLabels: Readonly<Record<ArtifactKind, string>> = {
  deployable: "Deployable",
  test_only: "Test only",
};

/** `Escrow.json`: the compiled file the SHA-256 is taken over. */
export const compiledFileName = (contractName: string) => `${contractName}.json`;

/** `3f2a9c1d04b7…e91a2c`: enough to compare by eye; the full value is copied or hovered. */
export function shortSha256(sha256: string): string {
  return sha256.length <= 20 ? sha256 : `${sha256.slice(0, 12)}…${sha256.slice(-6)}`;
}

/** "Oct 26" (UTC), as in the frame. */
export function formatGenerated(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(iso));
}

export const countLabel = (count: number) => `${count} contract artifact${count === 1 ? "" : "s"}`;
