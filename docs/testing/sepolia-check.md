# Sepolia deployment check (#279, F-18)

One manual check that a human-approved run deploys to Sepolia and shows Confirmed with an explorer link.
It is not part of automated tests (TST-12: CI uses `hardhat-node`, never Sepolia).

**Rules while you do it**
- Never write the RPC URL, a key, a seed phrase or a wallet secret in this file, in a commit, in a PR, in a log or in chat. Use `<SEPOLIA_RPC_URL>` and short addresses only (R7).
- The deployer wallet is created by ChainOps in the worker. You only fund its public address.
- Do this last. It does not block TM7 sign-off (#422).

## Before you start

| Need | Check |
|---|---|
| #244, #259, #229, #375 merged and closed | `gh issue view <n> --json state` |
| Stack runs on the latest `main` | `git switch main && git pull --ff-only && pnpm dev` |
| Worker is running (it creates the Sepolia deployer key) | worker container is up, no restart loop |
| A Sepolia RPC endpoint you control | keep the URL private |
| Faucet ETH for the project's Sepolia wallet | enough for the frozen max cost shown in the wizard |
| An org owner or approver account, and a different developer account if self-approval is off | Approvals page |
| A run on the default branch that passed Build, Test, Slither and Policy | Runs page |

## Steps

Fill the **Result** column as you go. Note the time (UTC, to the second) at each marked step.

| # | Step | Where | Expected | Result |
|---|---|---|---|---|
| 1 | Create or open the Sepolia environment. Enter `<SEPOLIA_RPC_URL>`, set confirmations to the default, set the explorer URL (https). | Project → Environments | Saved; connection shows reachable; the RPC URL is never shown again | |
| 2 | Wait for the deployer address to appear (the worker generates the key). Copy the public address. | Environment page | Address shown, not "pending" | |
| 3 | Fund that address from a faucet. Check the balance in ChainOps. | Environment page | Balance shows the faucet amount | |
| 4 | Make sure the run is approved by a **human** (not a system approval). | Approvals | Run shows Approved, decided by a person | |
| 5 | Open the deploy wizard for the run and pick the Sepolia environment. | Run → Deploy | The Sepolia target is allowed; no denial reason; estimate is below the balance | |
| 6 | Fill constructor arguments for ChainVault, check the estimate, press Deploy. **Time T0 = Deploy pressed.** | Wizard | Deployment appears as Pending · Queued | |
| 7 | Watch the deployment page: Pending · Queued, then Pending · Submitted, then Pending · Confirming, then Confirmed. **T1 = Pending · Submitted shown. T2 = Confirmed shown.** It needs the Sepolia confirmation count (2). | Deployment detail | Status Confirmed; tx hash shown; explorer link opens the transaction on Sepolia | |
| 8 | Open the explorer link. Check the contract creation tx succeeded and the address has code. | Sepolia explorer | Status success; contract address matches | |
| 9 | Open the Contract Registry. **T3 = entry shown.** | Project → Contract Registry | Entry exists for Sepolia with the address, version, ABI and Active status | |
| 10 | Open the contract page. Check the Watcher row. | Registry → contract | **Watcher Active** once M3's real watcher is merged (#205). Until then it shows "Not monitored". | |
| 11 | Deploy again if you want to check supersede (needs more faucet ETH). | Run → Deploy | New version Active; old one Superseded | |

## Negative checks (quick, optional)

| Check | Expected |
|---|---|
| Try Sepolia on a run with system approval only | The wizard denies it with a reason; no transaction is sent |
| Try the page as a user outside the project | Not found |

## Result note (fill in, then commit)

Date (UTC): `<yyyy-mm-dd>` · Run by: `<name>` · `main` commit: `<sha>` · ChainOps version: `<tag or sha>`

| Item | Value |
|---|---|
| Network / chain ID | Sepolia / 11155111 |
| Contract | ChainVault |
| Deployer address (public) | `<0x…>` |
| Contract address | `<0x…>` |
| Transaction hash | `<0x…>` |
| Block number | `<n>` |
| Faucet amount / cost / gas used | `<…>` / `<…>` / `<…>` |
| Explorer link works | yes / no |

| Timing | UTC time | Seconds since T0 |
|---|---|---|
| T0 Deploy pressed | | 0 |
| T1 Submitted shown | | |
| T2 Confirmed shown | | |
| T3 Registry entry shown | | |

| Acceptance | Result |
|---|---|
| Registry entry on Sepolia | met / not met |
| Watcher Active | met / not met — pending #205 if it still shows Not monitored |
| This note has the tx hash and timings | met when filled |

**Problems found:** `<none, or list; each defect becomes a fix ticket for the owning module, not a change here>`

**Screenshots:** `<docs/testing/img/… names only; no RPC URL, key or personal data visible>`
