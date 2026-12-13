// Demo data added by later tickets on top of the S-02 baseline, in dependency order.
// Development only, like the rest of this CLI.
import { demoEnvironmentsStep, demoReleaseStep } from "../../test/support/m1/demo-release.js";
import { demoDeploymentsStep } from "../../test/support/m2/demo-deployments.js";
import type { DemoSeedStep } from "./provision.js";

export const demoSeedExtensions: readonly DemoSeedStep[] = [
  demoReleaseStep,
  demoEnvironmentsStep,
  demoDeploymentsStep,
];
