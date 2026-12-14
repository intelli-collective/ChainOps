import { PublicFeaturePage } from "./public-feature-page";

export function SecurityPageView() {
  return (
    <PublicFeaturePage
      active="security"
      eyebrow="SECURITY & GOVERNANCE"
      heading="Security built into every release."
      lead="Turn security findings into release decisions with automated analysis, policy gates and human approval where it matters."
      pillars={[
        {
          title: "Automated analysis",
          description: "Run established smart-contract security tooling on exact revisions.",
        },
        {
          title: "Policy-based gates",
          description: "Allow, block or require review using project release rules.",
        },
        {
          title: "Governed approvals",
          description: "Give reviewers the evidence needed before sensitive deployments.",
        },
      ]}
      artworkSrc="/public-pages/security-art.webp"
      artworkAlt="ChainOps security and governance shield diagram"
      bottomTrail="Structured findings · release policies · approvals · audit history"
    />
  );
}
