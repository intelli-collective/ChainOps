// @provider m2
// @consumers web (deployment request screen)
// M2 preflight answer (contracts.d.ts §13).

/** M2 preflight answer (HTTP body of `POST …/deployment-attempts` on failure carries the same reasons). */
export interface PreflightResult {
  readonly gasLimit: bigint;
  readonly maxFeePerGasWei: bigint;
  readonly maxCostWei: bigint;
  readonly balanceWei: bigint;
  readonly balanceAfterWei: bigint;
}
