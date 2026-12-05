// Shared contract suites (ADR-010 rule 6, TST-11): one suite, written once by the provider, that
// both the real facade and its stand-in must pass, so stand-ins stay truthful.
import { beforeEach, describe } from "vitest";

/** Which side of the contract a suite run is testing. */
export type ContractSubject = "real" | "stand-in";

/**
 * Defines a contract suite for facade type `T`. The returned function runs the suite against one
 * implementation; call it once with the real provider and once with the stand-in.
 * `factory` runs before every test, so each test gets a fresh implementation.
 *
 * ```ts
 * export const deploymentGateContract = defineContractSuite<DeploymentGate>("DeploymentGate", (gate) => {
 *   it("[C-0xx] ...", async () => { expect(await gate().check(...)).toEqual(...) });
 * });
 * deploymentGateContract("stand-in", () => new DeploymentGateStandIn());
 * ```
 */
export function defineContractSuite<T>(
  contract: string,
  suite: (subject: () => T) => void,
): (side: ContractSubject, factory: () => T | Promise<T>) => void {
  return (side, factory) => {
    describe(`${contract} contract (${side})`, () => {
      let current: T | undefined;
      beforeEach(async () => {
        current = await factory();
      });
      suite(() => {
        if (current === undefined) throw new Error(`${contract}: subject used outside a test`);
        return current;
      });
    });
  };
}
