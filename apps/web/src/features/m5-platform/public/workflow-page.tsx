import { PublicFeaturePage } from "./public-feature-page";

export function WorkflowPageView() {
  return (
    <PublicFeaturePage
      active="workflow"
      eyebrow="CHAINOPS WORKFLOW"
      heading="From commit to contract."
      lead="A traceable smart-contract lifecycle that connects source changes, validation, approval, release and on-chain operations."
      pillars={[
        {
          title: "Connect the source",
          description: "Use GitHub as the source of truth for every revision.",
        },
        {
          title: "Validate every change",
          description: "Compile, test and scan before a revision can move forward.",
        },
        {
          title: "Release with control",
          description: "Govern approvals and deploy the exact validated artifact.",
        },
      ]}
      artworkSrc="/public-pages/workflow-art.webp"
      artworkAlt="ChainOps smart-contract workflow diagram"
      bottomTrail="GitHub → CI → Security → Approval → Release → Deployment → Monitoring"
    />
  );
}
