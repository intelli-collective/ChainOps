// Demo data added by later tickets on top of the S-02 baseline, in dependency order.
// Development only, like the rest of this CLI.
import {
  demoArtifactFilesStep,
  demoEnvironmentsStep,
  demoReleaseStep,
} from "../../test/support/m1/demo-release.js";
import { demoRunsStep } from "../../test/support/m1/demo-runs.js";
import { demoDeploymentsStep } from "../../test/support/m2/demo-deployments.js";
import { demoGovernanceStep } from "../../test/support/m4/demo-governance.js";
import { demoScansStep } from "../../test/support/m4/demo-scans.js";
import { demoAlertRulesStep } from "../../test/support/m3/demo-alert-rules.js";
import { demoNotificationsStep } from "../../test/support/m5/demo-seed-notifications.js";
import { demoWatchersStep } from "../../test/support/m3/demo-watchers.js";
import type { DemoSeedStep } from "./provision.js";

export const demoSeedExtensions: readonly DemoSeedStep[] = [
  demoRunsStep,
  demoReleaseStep,
  demoGovernanceStep,
  demoScansStep,
  demoArtifactFilesStep,
  demoEnvironmentsStep,
  demoDeploymentsStep,
  demoWatchersStep,
  demoAlertRulesStep,
  demoNotificationsStep,
];
