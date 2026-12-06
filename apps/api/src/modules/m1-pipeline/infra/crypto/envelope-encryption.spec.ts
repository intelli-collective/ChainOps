import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  type AadParts,
  buildKeyRing,
  decryptEnvelope,
  encryptEnvelope,
  EnvelopeDecryptionError,
} from "./envelope-encryption.js";

const INSTALL_ID = "00000000-0000-4000-8000-000000000001";
const KEY_A = randomBytes(32).toString("base64");
const KEY_B = randomBytes(32).toString("base64");

const aad: AadParts = {
  table: "pipeline.github_app_credentials",
  column: "private_key_enc",
  rowId: "019ae000-0000-7000-8000-000000000001",
};

describe("envelope encryption (ADR-016)", () => {
  it("[AC-T-M1-003] round-trips plaintext for github-app and deployer-key purposes", () => {
    const ring = buildKeyRing(KEY_A);
    const pem = "-----BEGIN RSA PRIVATE KEY-----\nTEST_PLACEHOLDER\n-----END RSA PRIVATE KEY-----";
    const envelope = encryptEnvelope(ring, INSTALL_ID, "github-app", aad, pem);

    expect(envelope.split(".")).toHaveLength(5);
    expect(envelope.startsWith("v1.k1.")).toBe(true);
    expect(decryptEnvelope(ring, INSTALL_ID, "github-app", aad, envelope).toString("utf8")).toBe(
      pem,
    );

    const rawKey = randomBytes(32);
    const walletAad: AadParts = {
      table: "pipeline.deployer_wallets",
      column: "private_key_enc",
      rowId: "019ae000-0000-7000-8000-000000000002",
    };
    const walletEnvelope = encryptEnvelope(ring, INSTALL_ID, "deployer-key", walletAad, rawKey);
    expect(decryptEnvelope(ring, INSTALL_ID, "deployer-key", walletAad, walletEnvelope)).toEqual(
      rawKey,
    );
  });

  it("[AC-T-M1-003] fails decryption with a wrong root key", () => {
    const ringA = buildKeyRing(KEY_A);
    const ringB = buildKeyRing(KEY_B);
    const envelope = encryptEnvelope(ringA, INSTALL_ID, "github-app", aad, "secret-value");

    expect(() => decryptEnvelope(ringB, INSTALL_ID, "github-app", aad, envelope)).toThrow(
      EnvelopeDecryptionError,
    );
  });

  it("[AC-T-M1-003] fails decryption when AAD (rowId, column, table, or purpose) changes", () => {
    const ring = buildKeyRing(KEY_A);
    const envelope = encryptEnvelope(ring, INSTALL_ID, "github-app", aad, "secret-value");

    expect(() =>
      decryptEnvelope(ring, INSTALL_ID, "github-app", { ...aad, rowId: "other-row" }, envelope),
    ).toThrow(EnvelopeDecryptionError);
    expect(() =>
      decryptEnvelope(
        ring,
        INSTALL_ID,
        "github-app",
        { ...aad, column: "webhook_secret_enc" },
        envelope,
      ),
    ).toThrow(EnvelopeDecryptionError);
    expect(() => decryptEnvelope(ring, INSTALL_ID, "rpc-url", aad, envelope)).toThrow(
      EnvelopeDecryptionError,
    );
  });

  it("[AC-T-M1-003] fails decryption when a tag byte flips or kid is unknown", () => {
    const ring = buildKeyRing(KEY_A);
    const envelope = encryptEnvelope(ring, INSTALL_ID, "github-app", aad, "secret-value");
    const parts = envelope.split(".");
    const tagBuf = Buffer.from(parts[4]!, "base64url");
    tagBuf[0] = tagBuf[0]! ^ 0xff;
    const tamperedTag = [...parts.slice(0, 4), tagBuf.toString("base64url")].join(".");

    expect(() => decryptEnvelope(ring, INSTALL_ID, "github-app", aad, tamperedTag)).toThrow(
      EnvelopeDecryptionError,
    );

    const unknownKid = ["v1", "k99", ...parts.slice(2)].join(".");
    expect(() => decryptEnvelope(ring, INSTALL_ID, "github-app", aad, unknownKid)).toThrow(
      EnvelopeDecryptionError,
    );
  });

  it("[AC-T-M1-003] decrypts envelopes created with the previous key during rotation", () => {
    const oldRing = buildKeyRing(KEY_A);
    const oldEnvelope = encryptEnvelope(oldRing, INSTALL_ID, "github-app", aad, "webhook-secret");

    // Simulate rewriting kid to k0 as the previous key in a rotated ring.
    const rotatedOldEnvelope = `v1.k0.${oldEnvelope.split(".").slice(2).join(".")}`;
    const rotatedRing = buildKeyRing(KEY_B, KEY_A);
    expect(
      decryptEnvelope(rotatedRing, INSTALL_ID, "github-app", aad, rotatedOldEnvelope).toString(
        "utf8",
      ),
    ).toBe("webhook-secret");
  });

  it("[AC-T-M1-003] uses a fresh random IV per encryption", () => {
    const ring = buildKeyRing(KEY_A);
    const e1 = encryptEnvelope(ring, INSTALL_ID, "github-app", aad, "same-secret");
    const e2 = encryptEnvelope(ring, INSTALL_ID, "github-app", aad, "same-secret");
    expect(e1).not.toBe(e2);
  });
});
