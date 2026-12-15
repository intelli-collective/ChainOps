// Gas cap for the deployment preflight (ADR-017 rule 3.2-8, ADR-025 rule 8, DEC-M2-007).
// ASSUMPTION: DEC-M2-007 is still OPEN and C-019 (DeployRpcClient) has no method that returns the
// latest block gas limit, which is the documented default cap. Until C-019 gets one (a contract
// change that M1 and the lead must approve), the cap is this fixed value. It is deliberately
// conservative: the local hardhat-node reports a 60,000,000 block gas limit (checked 15 Dec 2026),
// so a deployment between 30M and 60M gas is refused here although the chain would mine it. If
// the chain limit is lower than this value (a custom node), the node refuses at broadcast instead.

/** Half of the local hardhat-node block gas limit; a conservative stand-in for the real limit. */
export const DEFAULT_GAS_CAP = 30_000_000n;

/** The estimate plus a 20% safety margin, rounded up (Error-Codes: "Estimate x 1.2"). */
export function withGasBuffer(estimate: bigint): bigint {
  return (estimate * 12n + 9n) / 10n;
}

/** True when the buffered estimate is above the cap. */
export function exceedsGasCap(estimate: bigint, cap: bigint = DEFAULT_GAS_CAP): boolean {
  return withGasBuffer(estimate) > cap;
}
