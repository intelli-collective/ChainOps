/**
 * Landing copy. Titles and one-line descriptions come from the dev-interim landing page.
 * ASSUMPTION: the `detail` texts are new and follow the product flow in AGENTS.md section 1
 * (push, run, one approval, deploy, registry, watcher, alert, audit). If a step is renamed,
 * these sentences must change with it.
 */

export const WORKFLOW_STEPS = [
  { title: "Develop", description: "Push code to your GitHub repository." },
  { title: "Validate", description: "Compile, test and run security analysis." },
  { title: "Govern", description: "Apply policies and require an approval." },
  { title: "Deploy", description: "Deploy to a local network or Sepolia." },
  { title: "Monitor", description: "Track events and contract activity." },
  { title: "Operate", description: "Get alerts and keep the audit history." },
] as const;

export const CAPABILITIES = [
  {
    title: "CI/CD pipelines",
    summary: "Automate build, test and security analysis for every source revision.",
    detail:
      "Every push to a connected GitHub repository starts a run: build, test, Slither and policy checks. The run keeps the commit and each result together.",
  },
  {
    title: "Security validation",
    summary: "Run established analyzers such as Slither and apply your own policies.",
    detail:
      "Findings are listed by severity with their source location. Policy decisions are recorded separately, so you can see why a release was held.",
  },
  {
    title: "Governed deployment",
    summary: "Approval workflows and transaction tracking before anything reaches a network.",
    detail:
      "A run needs one approval before it deploys. The transaction is tracked until it is confirmed, and a refused run never reaches the signer.",
  },
  {
    title: "Contract registry",
    summary: "Deployed addresses, versions, artifacts and full history in one place.",
    detail:
      "Confirmed deployments are recorded with their address, version, artifact and network, so you can find any contract and see where it came from.",
  },
  {
    title: "Monitoring and alerts",
    summary: "Watch contract events and relevant transaction activity as they happen.",
    detail:
      "Watchers follow your deployed contracts and raise an alert when something relevant happens. Alerts reach your team as notifications.",
  },
  {
    title: "Audit trail",
    summary: "Complete traceability from commit to on-chain operations.",
    detail:
      "The commit, checks, approval, artifact and deployment stay linked, so you can show exactly how a release reached a network.",
  },
] as const;

export const BENEFITS = [
  {
    title: "Deploy with confidence",
    description: "Validated, policy-compliant releases with full traceability.",
  },
  {
    title: "Work as one team",
    description: "Clear approval workflows and a shared audit history.",
  },
  {
    title: "Stay informed in production",
    description: "Monitoring and configurable alerts once a contract is live.",
  },
] as const;

export const INTEGRATIONS = [
  { name: "GitHub", logo: "/landing/github.svg", width: 32, height: 32 },
  { name: "Hardhat", logo: "/landing/hardhat.svg", width: 32, height: 32 },
  { name: "Foundry", logo: "/landing/foundry.png", width: 32, height: 32 },
  { name: "Slither", logo: "/landing/slither.png", width: 56, height: 31 },
  { name: "Ethereum", logo: "/landing/ethereum.png", width: 20, height: 32 },
] as const;
