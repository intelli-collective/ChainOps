import type { m4 } from "@chainops/contracts";
import { describe, expect, it } from "vitest";
import { gateDenialReasons } from "./gate-decision.js";

const view = (over: Partial<m4.RunGovernanceView>): m4.RunGovernanceView =>
  ({
    approvalStatus: "approved",
    approvalSource: "human",
    policyDecision: "allowed",
    policyVersion: 1,
    ...over,
  }) as m4.RunGovernanceView;

describe("gateDenialReasons (ADR-022 rules 2.5, 8.2)", () => {
  const cases: Array<[string, string, m4.GateTarget, m4.RunGovernanceView | undefined, string[]]> =
    [
      ["human approved", "main", "local_hardhat", view({}), []],
      ["human approved", "main", "sepolia", view({}), []],
      ["system approved", "main", "local_hardhat", view({ approvalSource: "system" }), []],
      [
        "system approved",
        "main",
        "sepolia",
        view({ approvalSource: "system" }),
        ["AUTO_APPROVAL_LOCAL_ONLY"],
      ],
      [
        "pending",
        "main",
        "sepolia",
        view({ approvalStatus: "pending_approval", approvalSource: null }),
        ["APPROVAL_PENDING"],
      ],
      [
        "rejected",
        "main",
        "local_hardhat",
        view({ approvalStatus: "rejected" }),
        ["APPROVAL_REJECTED"],
      ],
      [
        "closed by reevaluation",
        "main",
        "local_hardhat",
        view({
          approvalStatus: "pending_approval",
          approvalSource: null,
          policyDecision: "blocked",
          closedByReevaluation: true,
        }),
        ["POLICY_BLOCKED"],
      ],
      [
        "blocked but still pending",
        "main",
        "local_hardhat",
        view({
          approvalStatus: "pending_approval",
          policyDecision: "blocked",
          closedByReevaluation: false,
        }),
        ["POLICY_BLOCKED", "APPROVAL_PENDING"],
      ],
      [
        "no entry, allowed stage",
        "main",
        "sepolia",
        view({ approvalStatus: null, approvalSource: null }),
        ["NO_APPROVAL_ENTRY"],
      ],
      [
        "no entry, blocked",
        "main",
        "sepolia",
        view({ approvalStatus: null, approvalSource: null, policyDecision: "blocked" }),
        ["NO_APPROVAL_ENTRY", "POLICY_BLOCKED"],
      ],
      [
        "no entry, no evaluation",
        "main",
        "sepolia",
        view({ approvalStatus: null, approvalSource: null, policyDecision: null }),
        ["NO_APPROVAL_ENTRY", "POLICY_EVALUATION_MISSING"],
      ],
      [
        "non-main, no entry",
        "feature/x",
        "local_hardhat",
        view({ approvalStatus: null, approvalSource: null }),
        ["NO_APPROVAL_ENTRY", "NOT_RELEASE_BRANCH"],
      ],
      [
        "no view at all",
        "main",
        "sepolia",
        undefined,
        ["NO_APPROVAL_ENTRY", "POLICY_EVALUATION_MISSING"],
      ],
    ];
  it.each(cases)("[C-013] %s on %s -> %s", (_n, branch, target, v, expected) => {
    expect(gateDenialReasons(branch, target, v)).toEqual(expected);
  });
});
