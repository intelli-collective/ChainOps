# Demo script: sign-up to alert (#194)

A person who did not build ChainOps follows these steps on a clean clone of `main`. Nothing is
seeded. `apps/web/e2e/flow.e2e.ts` runs the same flow in CI against a fake GitHub.

## Before the demo

1. `corepack enable && pnpm install && pnpm chainops:init`.
2. Set up the GitHub App and the webhook relay (Local-Setup §3).
3. Prepare the runner image and set `CHAINOPS_RUNNER_IMAGE` and `CHAINOPS_RUNNER_IMAGE_DIGEST`
   (`infra/compose/Runner-Control.md`).
4. Make a demo repository from `apps/api/test/fixtures/chainvault`, using
   `variants/fixed/Escrow.sol` as `contracts/Escrow.sol`, and grant it to the App.
5. `pnpm dev`, then open `http://localhost:3000`.

The person who pushes must not be the person who approves: self-approval is off by default.

## Steps

| # | Do | Expect |
|---|---|---|
| 1 | Sign up. Open the verification link from `docker compose … logs worker`. | "Email address confirmed" |
| 2 | Create an organization. | The organization's Projects page |
| 3 | Integrations → Connect GitHub. | "Connected", with the granted repository |
| 4 | Create a project on the demo repository. | The Build page with run #1 |
| 5 | As someone else, push a commit to `main`. | A new run; all six stages pass |
| 6 | Environments → Add environment → Local Hardhat. | "Reachable" |
| 7 | Approvals → open the pushed run → Approve. | "Run approved" |
| 8 | Deployments → New: the run, `Escrow`, Local, two addresses, Deploy now. | "Deployment confirmed" |
| 9 | Contract Registry. | `Escrow v1`, Active, monitoring Active |
| 10 | Alerts → Rules → New: event `Deposited`, threshold 0, window 1 minute. | The rule is Enabled |
| 11 | Send a deposit (below), wait a minute, mine a block (below). | An Open alert |
| 12 | Notifications, then the project's Audit Trail. | The alert; approval and deployment events |

Run #1 ends in **Execution error** at Slither: the run made at project creation has no commit
SHA. This is a known defect; continue with the pushed run.

Steps 1–3 of "Before the demo" and steps 3 and 5 use real GitHub, which CI does not test.

## Deposit and mine on Local

Run from the repository root. Replace `<CONTRACT>` with the registry address. The sender is the
public Hardhat account #0, which deployed the contract.

```bash
rpc() {
  docker compose --env-file .env -f infra/compose/compose.yaml -f infra/compose/compose.dev.yaml \
    exec -T hardhat-node node -e 'fetch("http://127.0.0.1:8545",{method:"POST",
    headers:{"content-type":"application/json"},body:process.argv[1]})
    .then(r=>r.text()).then(console.log)' "$1"
}
# step 11: deposit 1 wei
rpc '{"jsonrpc":"2.0","id":1,"method":"eth_sendTransaction","params":[{"from":"0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266","to":"<CONTRACT>","value":"0x1","data":"0xd0e30db0"}]}'
# a minute later: a new block moves chain time past the alert window
rpc '{"jsonrpc":"2.0","id":2,"method":"evm_mine","params":[]}'
```

## Sepolia (by hand only)

CI does not test Sepolia, because it needs a funded key and an RPC URL. After step 7, add a
Sepolia environment with your own RPC URL, fund the deployer address it shows, and repeat steps
8 and 9. Use a test wallet only, and never paste the URL or a key into an issue or a log.

## Replaying a push

- **On the demo stack:** redeliver from the GitHub App's *Advanced* page. A repeated delivery
  makes no second run.
- **Without GitHub:** start the E2E stack and run the flow test, which sends a signed push
  twice (`signedPush` in `apps/web/e2e/support/stack.ts`):

  ```bash
  node infra/compose/e2e/setup.mjs   # set E2E_RUNNER_IMAGE_DIGEST first
  export COMPOSE_PROJECT_NAME=chainops-e2e   # keeps your own database untouched
  docker compose --env-file .env --env-file .e2e/e2e.env -f infra/compose/compose.yaml \
    -f infra/compose/compose.dev.yaml -f infra/compose/compose.e2e.yaml up -d
  pnpm test:e2e
  ```

  Stop your everyday stack first: both use ports 3000 and 3001.
