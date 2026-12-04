// @provider platform (lead, packages/contracts)
// @consumers m1, m2, m3, m4, m5, web
// Zod helpers for JSON shapes (ADR-005 rules 6, 13, 15-17; Repository-Structure §4).
import { z } from "zod";
import type {
  Address,
  BlockNumberString,
  ChainId,
  CommitSha,
  CorrelationId,
  IsoUtcString,
  TxHash,
  Uint64String,
  UserId,
  WeiString,
} from "./brands.js";
import { CHAIN_ID_VALUES } from "./brands.js";
import { SYSTEM_COMPONENT_VALUES } from "./context.js";

const DECIMAL = /^(0|[1-9][0-9]*)$/;
const MAX_UINT64 = 2n ** 64n - 1n;
// ASSUMPTION: wei amounts are bounded by the EVM word (uint256). If a wider value must pass,
// only this bound changes.
const MAX_UINT256 = 2n ** 256n - 1n;

function decimalString<B extends string>(max: bigint, label: string) {
  return (
    z
      .string()
      .regex(DECIMAL, `${label} must be a decimal integer string without sign or leading zeros`)
      // Zod 4 runs this even when the regex failed: skip non-decimals (the regex already reported
      // them, and BigInt() throws on "1e18") so each bad value gets exactly one issue.
      .refine((v) => !DECIMAL.test(v) || BigInt(v) <= max, `${label} is out of range`)
      .transform((v) => v as B)
  );
}

/** Integer wei as a decimal string (ADR-005 rule 13). Parse with `BigInt(v)`. */
export const weiString = decimalString<WeiString>(MAX_UINT256, "wei");
/** Unsigned 64-bit integer as a decimal string: gas, nonce, log index (ADR-005 rule 13). */
export const uint64String = decimalString<Uint64String>(MAX_UINT64, "uint64");
/**
 * Block number as a decimal string (ADR-005 rule 13).
 * ASSUMPTION: the name `blockNumberString` is new; it follows the `BlockNumberString` type.
 */
export const blockNumberString = decimalString<BlockNumberString>(MAX_UINT64, "block number");

/** ISO 8601 UTC with milliseconds and `Z`, e.g. "2027-01-15T09:30:12.345Z" (ADR-005 rule 6). */
export const isoUtc = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
    "expected ISO 8601 UTC with milliseconds and Z",
  )
  .refine((v) => {
    const t = Date.parse(v);
    return Number.isFinite(t) && new Date(t).toISOString() === v;
  }, "not a real calendar time")
  .transform((v) => v as IsoUtcString);

/**
 * `0x` + 40 hex, normalised to lowercase (ADR-005 rule 16: stored lowercase, compared lowercased).
 * ASSUMPTION: input of any casing is accepted and the EIP-55 checksum is not verified here
 * (that needs keccak; viem does it at the API edge, ADR-014). If checksum validation must happen
 * in the schema, this helper gains a viem dependency.
 */
export const address = z
  .string()
  .regex(/^0x[0-9a-fA-F]{40}$/, "expected 0x + 40 hex characters")
  .transform((v) => v.toLowerCase() as Address);

/** `0x` + 64 hex, normalised to lowercase (ADR-005 rule 17). */
export const txHash = z
  .string()
  .regex(/^0x[0-9a-fA-F]{64}$/, "expected 0x + 64 hex characters")
  .transform((v) => v.toLowerCase() as TxHash);

/**
 * Git commit SHA, 40 lowercase hex (contracts.d.ts §1 `CommitSha`).
 * ASSUMPTION: the helper name is new; uppercase input is rejected, matching the type's doc.
 */
export const commitSha = z
  .string()
  .regex(/^[0-9a-f]{40}$/, "expected 40 lowercase hex characters")
  .transform((v) => v as CommitSha);

/** Chain ID as a JSON number (ADR-005 rule 15); only the two chains of BR-008. */
export const chainId: z.ZodType<ChainId> = z.union([
  z.literal(CHAIN_ID_VALUES[0]),
  z.literal(CHAIN_ID_VALUES[1]),
]);

/**
 * UUID typed as one branded ID, e.g. `uuidOf<RunId>()`.
 * ASSUMPTION: any RFC 9562 version is accepted (v7 for row IDs, v5 for notification event IDs).
 * Output is lowercase (PostgreSQL's form), because IDs are compared as strings, e.g. as job
 * singleton keys.
 */
export function uuidOf<T extends string>() {
  return z.uuid().transform((v) => v.toLowerCase() as T);
}

/** Correlation ID. ASSUMPTION: always a UUID (Caddy request ID or a new UUID v7, ADR-007 rule 16). */
export const correlationId = uuidOf<CorrelationId>();

/** `Actor` (ADR-002 rule 8), strict. */
export const actor = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("user"), userId: uuidOf<UserId>() }),
  z.strictObject({
    kind: z.literal("system"),
    component: z.enum(SYSTEM_COMPONENT_VALUES),
    onBehalfOfUserId: uuidOf<UserId>().optional(),
  }),
]);
