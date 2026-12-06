// ASSUMPTION: ADR-016 r2.4 names a platform package; ticket T-M1-003 places the helper in M1 because only M1 decrypts data-key purposes. If other modules need it, move it to packages/ with lead approval.
// ADR-016 rules 1-2: HKDF-SHA256 + AES-256-GCM envelope encryption helper.
// Reused by M1 GitHub App credentials (T-M1-003) and deployer wallet keys (T-M1-026).
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

export type EncryptionPurpose = "deployer-key" | "rpc-url" | "build-secret" | "github-app";

export interface AadParts {
  readonly table: string;
  readonly column: string;
  readonly rowId: string;
}

export interface RootKeyEntry {
  readonly kid: string;
  readonly key: Buffer;
}

export interface KeyRing {
  readonly current: RootKeyEntry;
  readonly previous?: RootKeyEntry;
}

const ENVELOPE_VERSION = "v1";
const IV_BYTES = 12;
const TAG_BYTES = 16;
const SUBKEY_BYTES = 32;

// ASSUMPTION: `kid` defaults to "k1" for the current root key and "k0" for the previous root key
// during rotation; if `chainops keys rotate` uses content-derived kids, update `buildKeyRing`.
export const DEFAULT_CURRENT_KID = "k1";
export const DEFAULT_PREVIOUS_KID = "k0";

export class EnvelopeDecryptionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EnvelopeDecryptionError";
  }
}

export function buildKeyRing(currentKeyBase64: string, previousKeyBase64?: string): KeyRing {
  const currentKey = Buffer.from(currentKeyBase64, "base64");
  if (currentKey.length !== SUBKEY_BYTES) {
    throw new Error("Root encryption key must be 32 bytes");
  }
  if (!previousKeyBase64) {
    return { current: { kid: DEFAULT_CURRENT_KID, key: currentKey } };
  }
  const previousKey = Buffer.from(previousKeyBase64, "base64");
  if (previousKey.length !== SUBKEY_BYTES) {
    throw new Error("Previous root encryption key must be 32 bytes");
  }
  return {
    current: { kid: DEFAULT_CURRENT_KID, key: currentKey },
    previous: { kid: DEFAULT_PREVIOUS_KID, key: previousKey },
  };
}

/** ADR-016 rule 1.3: HKDF-SHA256(ikm=root, salt=<install_id>, info="chainops/v1/<purpose>", 32). */
export function deriveSubkey(
  rootKey: Buffer,
  installId: string,
  purpose: EncryptionPurpose,
): Buffer {
  // ASSUMPTION: `installId` salt is encoded as UTF-8 bytes of the install UUID string.
  return Buffer.from(
    hkdfSync(
      "sha256",
      rootKey,
      Buffer.from(installId, "utf8"),
      `chainops/v1/${purpose}`,
      SUBKEY_BYTES,
    ),
  );
}

function buildAad(parts: AadParts, purpose: EncryptionPurpose): Buffer {
  return Buffer.from(`${parts.table}|${parts.column}|${parts.rowId}|${purpose}`, "utf8");
}

/**
 * Encrypts `plaintext` into `v1.<kid>.<iv>.<ciphertext>.<tag>` (ADR-016 rules 2.1-2.3).
 */
export function encryptEnvelope(
  keyRing: KeyRing,
  installId: string,
  purpose: EncryptionPurpose,
  aadParts: AadParts,
  plaintext: string | Uint8Array,
): string {
  const iv = randomBytes(IV_BYTES);
  const subkey = deriveSubkey(keyRing.current.key, installId, purpose);
  const cipher = createCipheriv("aes-256-gcm", subkey, iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(buildAad(aadParts, purpose));
  const input = typeof plaintext === "string" ? Buffer.from(plaintext, "utf8") : plaintext;
  const ciphertext = Buffer.concat([cipher.update(input), cipher.final()]);
  const tag = cipher.getAuthTag();
  subkey.fill(0);

  return [
    ENVELOPE_VERSION,
    keyRing.current.kid,
    iv.toString("base64url"),
    ciphertext.toString("base64url"),
    tag.toString("base64url"),
  ].join(".");
}

/**
 * Decrypts a `v1.<kid>.<iv>.<ciphertext>.<tag>` envelope, verifying AAD and auth tag.
 */
export function decryptEnvelope(
  keyRing: KeyRing,
  installId: string,
  purpose: EncryptionPurpose,
  aadParts: AadParts,
  envelope: string,
): Buffer {
  const parts = envelope.split(".");
  if (parts.length !== 5) {
    throw new EnvelopeDecryptionError("Malformed encryption envelope");
  }
  const [version, kid, ivB64, ctB64, tagB64] = parts;
  if (version !== ENVELOPE_VERSION || !kid || !ivB64 || !ctB64 || !tagB64) {
    throw new EnvelopeDecryptionError("Unsupported or incomplete encryption envelope");
  }

  const entry =
    kid === keyRing.current.kid
      ? keyRing.current
      : keyRing.previous && kid === keyRing.previous.kid
        ? keyRing.previous
        : undefined;
  if (!entry) {
    throw new EnvelopeDecryptionError("Unknown encryption key ID");
  }

  const iv = Buffer.from(ivB64, "base64url");
  const ciphertext = Buffer.from(ctB64, "base64url");
  const tag = Buffer.from(tagB64, "base64url");
  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) {
    throw new EnvelopeDecryptionError("Invalid IV or authentication tag length");
  }

  const subkey = deriveSubkey(entry.key, installId, purpose);
  try {
    const decipher = createDecipheriv("aes-256-gcm", subkey, iv, { authTagLength: TAG_BYTES });
    decipher.setAuthTag(tag);
    decipher.setAAD(buildAad(aadParts, purpose));
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch {
    throw new EnvelopeDecryptionError("Envelope authentication failed");
  } finally {
    subkey.fill(0);
  }
}

export type DataEncryptionPurpose = Exclude<EncryptionPurpose, "deployer-key">;

/**
 * Injectable data-key encryption service for api & worker (ADR-016 rule 1.2).
 * Never reads CHAINOPS_WALLET_KEY.
 */
@Injectable()
export class DataEncryptionService {
  private readonly keyRing: KeyRing;
  private readonly installId: string;

  constructor(config: ConfigService) {
    this.installId = config.getOrThrow<string>("CHAINOPS_INSTALL_ID");
    this.keyRing = buildKeyRing(
      config.getOrThrow<string>("CHAINOPS_DATA_KEY"),
      config.get<string>("CHAINOPS_DATA_KEY_PREVIOUS"),
    );
  }

  encrypt(purpose: DataEncryptionPurpose, aadParts: AadParts, plaintext: string): string {
    return encryptEnvelope(this.keyRing, this.installId, purpose, aadParts, plaintext);
  }

  decrypt(purpose: DataEncryptionPurpose, aadParts: AadParts, envelope: string): string {
    return decryptEnvelope(this.keyRing, this.installId, purpose, aadParts, envelope).toString(
      "utf8",
    );
  }
}
