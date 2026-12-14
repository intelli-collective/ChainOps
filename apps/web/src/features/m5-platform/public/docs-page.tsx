import { PublicFeaturePage } from "./public-feature-page";

export function DocsPageView() {
  return (
    <PublicFeaturePage
      active="docs"
      eyebrow="CHAINOPS DOCUMENTATION"
      heading="Understand every part of ChainOps."
      lead="Guides and references for setting up projects, running CI, governing releases, deploying contracts and operating them after launch."
      pillars={[
        {
          title: "Start with the concepts",
          description: "Learn projects, environments, artifacts, releases and monitoring.",
        },
        {
          title: "Follow real workflows",
          description: "Step through CI, security review, deployment and operations.",
        },
        {
          title: "Use technical references",
          description: "Find configuration and integration details when you need them.",
        },
      ]}
      artworkSrc="/public-pages/docs-art.webp"
      artworkAlt="ChainOps documentation overview diagram"
      bottomTrail="Getting started · concepts · workflows · integrations · reference"
    />
  );
}
