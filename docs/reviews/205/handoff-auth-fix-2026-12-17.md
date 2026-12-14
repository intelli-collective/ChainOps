# Final scoped watcher-read verification — 17 December 2026

The developer explicitly approved the narrow C-026 authorization extension. The earlier fail reports remain historical evidence; Fix round 5 in `handoff.md` records the now-passing integration flow.

| Command | Scope | Result | Key output |
| --- | --- | --- | --- |
| `node node_modules/typescript/bin/tsc -p apps/api/tsconfig.json --noEmit` | Final API types, including worker-restart test | PASS | Exit 0. |
| `node node_modules/eslint/bin/eslint.js apps/api/test/m3-registry-handoff.hardhat.int.spec.ts apps/api/src/modules/m2-deployment/public/registry-read.facade.ts apps/api/src/modules/m2-deployment/public/registry-read.int.spec.ts apps/api/src/modules/m2-deployment/jobs/sync-registry.handler.ts apps/api/src/modules/m2-deployment/jobs/sync-registry.handler.spec.ts` | All new/fixed TypeScript | PASS | Exit 0. |
| `node node_modules/prettier/bin/prettier.cjs --check apps/api/test/m3-registry-handoff.hardhat.int.spec.ts apps/api/src/modules/m2-deployment/public/registry-read.facade.ts apps/api/src/modules/m2-deployment/public/registry-read.int.spec.ts docs/predev/04-Contracts/Contract-Catalogue.md docs/predev/04-Contracts/Permission-Catalogue.md docs/predev/04-Contracts/contracts.d.ts` | Final code/canonical documentation formatting | PASS | All matched files use Prettier code style. |
| `git diff --check` | Whitespace | PASS | No output. |

Real-flow/authorization tests: 18/18 passed together; after adding actual worker restart, the real-flow case passed again (1/1). See Fix round 5 for exact commands and limitations. The disposable Hardhat node was stopped after testing.

The facade gives no new user or list/dashboard permissions. It requires the precise watcher component, explicit matching project, existing lifecycle action permission, and M5 C-002 verification of actual organization ownership and deletion state. Archived evidence remains readable so a handoff can create a paused watcher. Unrelated system actors, wrong/missing projects, wrong organizations, deleted projects and the existing outsider user are tested as denied.

Coverage: UNAVAILABLE, no reporter enabled. Full repository CI, non-author manual acceptance, independent/M2/lead review, hosting-criterion disposition, supersession-stop consumption and Local reset acceptance remain pending. No whole-ticket or module sign-off is claimed.

Git base is `22ff2f7c3f2e8ebbc62161b13b37a008cb55b6d7`; rebased head is `8d6c49d2795e8cb1cfce852ced2e0c688e436676`. Additional fixes and evidence remain local and uncommitted; no reviewed fix SHA exists, and nothing was pushed or marked ready remotely.
