# External integrations and trust contracts

## GitHub — M1

**SPEC-CONFIRMED, §§2,5.1,5.3–5.4 pp2,5–6.** Each installation has its own GitHub App; the setup page uses the app-manifest flow. An Org Owner/Admin installs it for a GitHub account/organization and grants all or selected repositories. GitHub redirects back with installation ID stored against the ChainOps organization. ChainOps stores repo metadata and stable GitHub repository ID, never a persistent source mirror and no GitHub password or personal token. Repository rename must not break association. App uninstall/repository grant removal sets projects Disconnected and push triggers cease.

The App has one webhook. M1 verifies its secret signature, deduplicates delivery ID and filters trigger branches before creating the exact-head-commit run. Checkout uses a short-lived App token. Laptop installs use smee.io or ngrok for reachability; domain VPS installs do not require that tunnel. Exact callback association, scopes, token refresh, signature algorithm/raw-body handling and ingress routes are not finalized in the PDF. A safe implementation of those details is proposed engineering work, not observed code.

## Local Hardhat and Sepolia RPC — M1 configuration, M2 deployment, M3 monitoring

**SPEC-CONFIRMED, §§2,5.6,6.1–6.6,7.1–7.6 pp2,7–15.** Only Local Hardhat and Sepolia are accepted. Local RPC belongs to `hardhat-node` inside the stack. Environment RPC is secret/encrypted, paired with network/chain identity, explorer, confirmations and deploy rule. M2 estimates gas/funding, submits contract-creation transactions and tracks receipts/confirmations. It never interprets transaction hash as confirmation. Local requires 1 confirmation and Sepolia 2. Unknown attempts are reconciled before another submission.

M3 polls confirmed log ranges every 2 seconds, decodes ABI events, persists cursor and event identities, handles duplicates/reorgs and catches up after failure. Alternative endpoints may be used when configured. Transaction rules need transaction/receipt/call data; internal calls may require traces. Provider limits, acquisition strategy, trace availability, retry/backoff values and explorer/faucet URLs are unresolved.

Local chain restart invalidates local contracts; Registry records become Local network reset. Reset detection and monitoring/deployment coordination are open. Deployer is not automatically contract owner/arbiter; ownership parameters come from constructor values. Test ETH funding is user's responsibility, including zero initial balance allowed. Mainnet/real-fund custody is OUT-OF-SCOPE.

## Tool execution — Hardhat and Slither in run container

**SPEC-CONFIRMED, §§5.2–5.4,8.1 pp5–7,15.** Node, Hardhat and Slither are preinstalled in a fresh run container; source is fetched at exact commit. Build/test commands are configuration; versions/results/logs are retained. Slither's raw execution status is distinct from normalized findings. Tool failure/timeout cannot be a clean scan. M4 stage hook is direct call or awaited job, not yet chosen. Dependency installation and untrusted code execution need resource/isolation controls; exact container security profile is not specified.

## Password-reset delivery and later email notifications — M5

**SPEC-CONFIRMED, §9.2 p17:** reset sends a secure time-limited link and token becomes invalid after use. **SPEC-CONFIRMED, §§7.5–7.6,9.7,12 pp13–15,18,22:** ordinary notification email is future work/provider pending. Current inbox is in-app. The reset-mail transport/provider and failure/retry user behavior must be decided without treating all email as excluded.

## Operator configuration

Database password, install encryption key and GitHub App details live in `.env`, never the repo; each install has an encryption key (§2 p2). Exact master-key/encryption method remains open (§12 p22). No cloud provider, object store, external secrets manager, separate broker, RPC library or monitoring vendor is finalized. Add any choice only under a recorded PROPOSED/accepted decision.
