import { SetMetadata } from "@nestjs/common";

/** Metadata key read by M5's global Idempotency-Key interceptor. */
export const IDEMPOTENCY_DELEGATED = "chainops.idempotency-delegated";

/**
 * Marks a POST route whose command owns its Idempotency-Key through the C-039 `IdempotencyStore`, in
 * the command's own transaction (#208, C-012). The global interceptor then leaves the key alone, so
 * the command and the interceptor never claim it twice. The route must validate the header itself.
 */
export const IdempotencyDelegated = () => SetMetadata(IDEMPOTENCY_DELEGATED, true);
