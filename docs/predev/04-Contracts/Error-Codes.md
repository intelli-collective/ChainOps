# Error-Code Catalogue

**Purpose:** the one shared list of error codes and reason codes. The same code means the same thing in an in-process `Result` (ADR-002 rule 7), a thrown `PlatformError`, a job failure and an HTTP Problem Details body (ADR-007 rules 6–9).
**Scope:** every code in the `ErrorCode` union and every reason-code family (`PermissionDenyReason`, `GateDenialReason`, `SignerRefusalCode`, `PreflightReason`, `RunAdmissionReason`) in `04-Contracts/contracts.d.ts`. Code location in the repository: `packages/contracts/src/errors/` (ADR-002 rule 7, ADR-007 rule 7).
**Read with:** ADR-002 (results vs throws), ADR-007 (Problem Details, status codes), ADR-017 (signer refusals), ADR-020 (permission refusals), ADR-022 (gate denials), ADR-024 (archive and tombstone), ADR-025 (preflight), API-Conventions API-10…14, API-23/24, Backend-Conventions BE-13…18.

Terms used here:
- **Error code**: the top-level machine code (`code` in a `Failure` or in Problem Details). Format `UPPER_SNAKE_CASE` with the owner prefix `PLATFORM_`, `M1_` … `M5_` (ADR-007 rule 7).
- **Reason code**: a more specific code inside `reasons[]` / `denialReasons[]` (ADR-007 rule 6). Reason codes have **no** module prefix, because the same reason can come from several places (for example `PROJECT_ARCHIVED` from `can()`, the signer and the M2 re-check). Their names are the ones fixed in the ADRs.
- **Category**: one of the seven failure categories (ADR-002 rule 7). `unavailable` is never returned; it is thrown.
- **Owner**: the module that defines the code and owns its UI message (ADR-007 rule 7).

Labels: **DECIDED** = named in an ADR or Gate 1; **PROPOSED** = added in this Phase 3 pack (Gate 2 confirms); **ASSUMPTION** = stated with what changes if wrong.

---

## 1. Rules

1. A module returns or throws only codes listed here. A new code is a contract change (two-owner rule, ADR-011 rule 9).
2. `message` / `detail` text never contains secrets, RPC URLs, SQL, stack traces or file paths (ADR-007 rule 6, BE-18).
3. When a denial has a reason, the top-level code is generic for the family and the reason goes in `reasons` / `denialReasons` (one or more). Example: approval refused → `M4_APPROVAL_NOT_ALLOWED` + `denialReasons: [{ code: 'SELF_APPROVAL_DISABLED', … }]`.
4. Disabled buttons use the same reason codes and the same messages (ADR-007 rule 9, ADR-027 rule 5.3).
5. Unknown codes in the UI show `detail` and `correlationId` (API-23).
6. A tenant mismatch (other organization or project, or a deleted project) is **404**, never 403 (ADR-007 rule 4, ADR-020 rule 1.7).

### 1.1 Category → HTTP status (PROPOSED default mapping used by the shared `toProblem()` helper)

| Category | HTTP | Notes |
|---|---|---|
| `invalidInput` | 400 | `errors[]` with `path` for field errors |
| `denied` | 403 | 401 for `PLATFORM_NOT_AUTHENTICATED` / `M5_WRONG_CREDENTIALS`; 404 when the actor is outside the tenant (rule 6) |
| `notFound` | 404 | |
| `conflict` | 409 | wrong state, archived, duplicate in flight |
| `staleContext` | 409 | the record changed since the user loaded it; UI reloads |
| `ineligible` | 409 | business precondition not met (gate, preflight) |
| `outcomeUnknown` | 409 | only for the M2 "Unknown" case; UI shows "Reconciliation needed" |
| thrown `UnavailableError` | 503 + `Retry-After` | jobs retry |
| thrown other | 500 | logged with correlation ID |

---

## 2. Error codes

Columns: **Code** · **HTTP** · **Owner** · **Category** · **Meaning / when used** · **User-facing message guidance** · **Status / source**.

### 2.1 PLATFORM (owner: lead, `apps/api/src/platform/`)

| Code | HTTP | Owner | Category | Meaning / when used | Message guidance | Status / source |
|---|---|---|---|---|---|---|
| `PLATFORM_VALIDATION_FAILED` | 400 | Platform | invalidInput | Body, query or job payload fails its Zod schema (unknown keys too, BE-32) | Attach each `errors[].message` to its form field; general text "Some fields need attention." | DECIDED ADR-007 r8, API-11 |
| `PLATFORM_NOT_AUTHENTICATED` | 401 | Platform | denied | No session, or session expired (idle 7 d / absolute 30 d) | "Please sign in again." Redirect to sign-in keeping the return path | DECIDED ADR-007 r8, ADR-019 r1 |
| `PLATFORM_CSRF_REJECTED` | 403 | Platform | denied | State-changing request failed the Fetch-Metadata / Origin check | "This request was blocked for your safety. Reload the page and try again." | PROPOSED code for ADR-019 r3 |
| `PLATFORM_NOT_FOUND` | 404 | Platform | notFound | Record does not exist **or** belongs to another tenant (rule 6) | "Not found, or you don't have access." Never say which | DECIDED ADR-007 r4, ADR-020 r1.7 |
| `PLATFORM_PAYLOAD_TOO_LARGE` | 413 | Platform | invalidInput | Body above the route limit (webhook 10 MB, ADR-018) | "The upload is too large." | DECIDED ADR-007 r8 |
| `PLATFORM_IDEMPOTENCY_IN_PROGRESS` | 409 | Platform | conflict | Same `Idempotency-Key` + same body still running | Silent: client waits and retries; if shown, "Still working on your previous request." | DECIDED ADR-007 r12 |
| `PLATFORM_IDEMPOTENCY_KEY_REUSED` | 422 | Platform | invalidInput | Same key, different body | Developer error; show generic "Something went wrong" + correlation ID | DECIDED ADR-007 r12 |
| `PLATFORM_RATE_LIMITED` | 429 | Platform | conflict | Throttler limit hit (global 300/min; auth routes stricter) | "Too many requests. Try again in N seconds." (from `Retry-After`) | DECIDED ADR-007 r13, ADR-019 r5 |
| `PLATFORM_INTERNAL_ERROR` | 500 | Platform | (thrown) | Unexpected error / bug | "Something went wrong." + correlation ID | DECIDED ADR-007 r8 |
| `PLATFORM_UNAVAILABLE` | 503 | Platform | (thrown) | Database or another dependency unreachable (e.g. Neon cold start beyond retry) | "ChainOps is temporarily unavailable. Try again shortly." | DECIDED ADR-007 r8, ADR-006 |
| `PLATFORM_NOT_MODIFIED` | 304 | Platform | — | Not an error body: `If-None-Match` matched on a polled GET (ADR-003 r9). Listed so the client treats it as "no change" | Never shown | PROPOSED (ADR-003 r9) |

### 2.2 M5 Platform & Access

| Code | HTTP | Owner | Category | Meaning / when used | Message guidance | Status / source |
|---|---|---|---|---|---|---|
| `M5_FORBIDDEN` | 403 | M5 | denied | `can()` refused a member; `denialReasons` holds the `PermissionDenyReason` (§3.1) | Use the reason message (§3.1) | DECIDED ADR-020 r1.7 |
| `M5_EMAIL_NOT_VERIFIED` | 403 | M5 | denied | Unverified account (hosted, `CHAINOPS_EMAIL_VERIFICATION=required`) tries anything but resend/sign-out | "Verify your e-mail address to continue." + Resend button | DECIDED ADR-019 r9.3 |
| `M5_PROJECT_NOT_FOUND` | 404 | M5 | notFound | Project tombstoned (deleted) or not visible | Same as `PLATFORM_NOT_FOUND` | DECIDED ADR-020 r1.1, ADR-024 r2.4 |
| `M5_PROJECT_ARCHIVED` | 409 | M5 | conflict | Mutating action on an archived project (`can()` or `assertProjectActiveInTx`) | "This project is archived and read-only. Restore it to make changes." | DECIDED ADR-020 r1.7, r5.1; BR-023 |
| `M5_PROJECT_NOT_ARCHIVED` | 409 | M5 | conflict | Delete requested for an Active project | "Archive the project before deleting it." | DECIDED ADR-024 r3.2 |
| `M5_ARCHIVE_BLOCKED_DEPLOYMENT_IN_FLIGHT` | 409 | M5 | conflict | Archive refused: a deployment attempt is Pending or Unknown; body lists the attempts | "A deployment is still in progress or needs reconciliation. Archive when it is finished." + links | DECIDED ADR-024 r2.1-3 |
| `M5_ORG_DELETE_BLOCKED_DEPLOYMENT_IN_FLIGHT` | 409 | M5 | conflict | Org delete refused for the same reason in any project; body lists projects | "Deployments are still in progress in: …" | DECIDED ADR-024 r4.2 |
| `M5_CONFIRMATION_TEXT_MISMATCH` | 400 | M5 | invalidInput | Typed confirmation (project or org name) does not match | "Type the exact name to confirm." | PROPOSED code for ADR-024 r3.1, r4.1 |
| `M5_SOLE_PM` | 409 | M5 | conflict | Removal / demotion / leave would leave a project without a PM (checked with a row lock inside the command) | "Assign another PM to <project> first." | DECIDED ADR-020 r4.4 (code PROPOSED) |
| `M5_TRANSFER_TARGET_INVALID` | 409 | M5 | conflict | New Owner is not a current org member, or is already Owner | "Choose a current member of this organization." | PROPOSED (ASSUMPTION: target must be a member) |
| `M5_PROJECT_NAME_TAKEN` | 409 | M5 | conflict | Project name already used in the organization | "A project with this name already exists." | PROPOSED (ASSUMPTION: name unique per org) |
| `M5_ALREADY_MEMBER` | 409 | M5 | conflict | Invitation for an e-mail that is already a member of that scope | "This person is already a member." | PROPOSED |
| `M5_APPROVER_NOT_DEVELOPER` | 400 | M5 | invalidInput | Run-approver list contains a user who is not a current Developer of the project | "Only Developers of this project can be run approvers." | PROPOSED (ADR-027 r4.4) |
| `M5_INVITATION_NOT_FOUND` | 404 | M5 | notFound | Token unknown | "This invitation link is not valid." | DECIDED ADR-027 r2 (code PROPOSED) |
| `M5_INVITATION_EXPIRED` | 409 | M5 | conflict | Older than 7 days | "This invitation has expired. Ask for a new one." | DECIDED ADR-027 r2.2 |
| `M5_INVITATION_REVOKED` | 409 | M5 | conflict | Revoked, replaced by a re-invite, voided by Resend, or org deleted | "This invitation is no longer valid." | DECIDED ADR-027 r2.5–2.6 |
| `M5_INVITATION_ALREADY_ACCEPTED` | 409 | M5 | conflict | Second use | "This invitation was already used." | DECIDED ADR-019 r9.4 |
| `M5_INVITATION_EMAIL_MISMATCH` | 403 | M5 | denied | Signed-in user's normalized e-mail ≠ invitation e-mail | "Sign in with the e-mail address this invitation was sent to." | DECIDED ADR-027 r2.4 |
| `M5_WRONG_CREDENTIALS` | 401 | M5 | denied | Wrong e-mail or password, **also** during the temporary lockout (ADR-019 r5.3) | Always exactly "Wrong email or password." | DECIDED ADR-019 r5.3 |
| `M5_PASSWORD_POLICY_FAILED` | 400 | M5 | invalidInput | 8–128 chars with a number and a symbol | "Use 8–128 characters with at least one number and one symbol." | DECIDED ADR-019 r4.2 |
| `M5_TERMS_NOT_ACCEPTED` | 400 | M5 | invalidInput | Sign-up without accepting terms/privacy | "Accept the terms and privacy policy to continue." | IF-M5-002 (code PROPOSED) |
| `M5_EMAIL_ALREADY_REGISTERED` | 409 | M5 | conflict | Sign-up with an existing e-mail | "An account with this e-mail exists. Sign in or reset your password." ASSUMPTION: accepted enumeration risk because hosted is invite-only; revisit if `open` on hosted | PROPOSED |
| `M5_SIGNUP_CLOSED` | 403 | M5 | denied | `CHAINOPS_SIGNUP_MODE=closed` | "Sign-up is closed on this instance." | DECIDED ADR-019 r8.1 |
| `M5_SIGNUP_INVITE_REQUIRED` | 403 | M5 | denied | `invite` mode without a valid invitation | "You need an invitation to create an account here." | DECIDED ADR-019 r8.1 |
| `M5_RESET_TOKEN_INVALID` | 400 | M5 | invalidInput | Reset token unknown, used or older than 30 min | "This reset link is not valid any more. Request a new one." | DECIDED ADR-019 r6.1 |
| `M5_VERIFICATION_TOKEN_INVALID` | 400 | M5 | invalidInput | Verification token unknown, used or older than 24 h | "This verification link is not valid any more." | DECIDED ADR-019 r9.3 |
| `M5_AUDIT_WRITE_FAILED` | 500 | M5 | (thrown) | Audit insert failed; the whole business change rolls back (ADR-008 r21) | "Something went wrong." + correlation ID | DECIDED ADR-028 r1.1 (code PROPOSED) |

### 2.3 M1 Pipeline & Execution

| Code | HTTP | Owner | Category | Meaning / when used | Message guidance | Status / source |
|---|---|---|---|---|---|---|
| `M1_SETUP_TOKEN_INVALID` | 401 | M1 | denied | GitHub App setup page without the right one-time `CHAINOPS_SETUP_TOKEN` | "Setup token missing or wrong." | DECIDED ADR-016 r6.1 |
| `M1_SETUP_ALREADY_COMPLETED` | 409 | M1 | conflict | Setup page after an App exists | "The GitHub App is already set up." | DECIDED ADR-016 r6.1 |
| `M1_GITHUB_NOT_CONNECTED` | 409 | M1 | ineligible | Wizard or repo action with no connected installation | "Connect GitHub for this organization first." | DECIDED ADR-026 r11 (code PROPOSED) |
| `M1_INSTALLATION_NOT_ACCESSIBLE` | 403 | M1 | denied | Callback `installation_id` not accessible to the GitHub user (spoofing guard) | "We couldn't confirm access to that GitHub installation." | DECIDED ADR-018 r1.1 |
| `M1_INSTALLATION_ALREADY_LINKED` | 409 | M1 | conflict | Installation already linked to another ChainOps org | "This GitHub installation is already linked to another organization." | DECIDED ADR-018 tests |
| `M1_REPOSITORY_NOT_GRANTED` | 404 | M1 | notFound | Repository not in the installation's grant | "ChainOps can't access this repository. Grant access in GitHub." | DECIDED ADR-026 r11 |
| `M1_REPOSITORY_ALREADY_LINKED` | 409 | M1 | conflict | The GitHub repository already backs another connected ChainOps project (T-14 unique key), including two people creating at the same time | "This repository is already linked to another project." | DECIDED lead, 13 Dec 2026 (#156) |
| `M1_RELEASE_BRANCH_MISSING` | 409 | M1 | ineligible | Repo has no `main` branch → project creation blocked | "This repository has no `main` branch. ChainOps releases only from `main`." | DECIDED Gate1 OQ-27, ADR-026 r7.2 |
| `M1_WEBHOOK_SIGNATURE_INVALID` | 401 | M1 | denied | Webhook HMAC missing/wrong; no payload stored, only capped metadata per ADR-018 r3.7 | Not user-facing (GitHub only) | DECIDED ADR-018 r2.4 |
| `M1_PIPELINE_CONFIG_INVALID` | 400 | M1 | invalidInput | Pipeline settings fail validation; field `errors[]` | Field messages | DECIDED ADR-024 r6.1 (code PROPOSED) |
| `M1_CONFIG_VERSION_CONFLICT` | 409 | M1 | staleContext | Concurrent config save lost the version race | "Settings changed while you were editing. Reload to see the latest." | DECIDED ADR-026 r4.3 |
| `M1_BUILD_VARIABLE_INVALID` | 400 | M1 | invalidInput | Bad variable name or value size | Field message | PROPOSED |
| `M1_BUILD_VARIABLE_NAME_TAKEN` | 409 | M1 | conflict | Duplicate variable name in the project | "A variable with this name exists." | PROPOSED |
| `M1_RUN_NOT_CANCELLABLE` | 409 | M1 | conflict | Cancel on a Finished run | "This run has already finished." | DECIDED ADR-026 r1.5 (code PROPOSED) |
| `M1_RUNS_DISABLED` | 409 | M1 | ineligible | Kill switch `CHAINOPS_RUNS_ENABLED=false`; reason `RUNS_DISABLED` | "New runs are paused on this instance." | DECIDED ADR-019 r8.2–8.3 |
| `M1_QUOTA_EXCEEDED` | 429 | M1 | ineligible | 20 runs/org/day (or other quota); reason `QUOTA_EXCEEDED`; `Retry-After` until quota resets | "Daily run limit reached for this organization." | DECIDED ADR-019 r8.2–8.3 |
| `M1_ENVIRONMENT_RPC_URL_REJECTED` | 400 | M1 | invalidInput | Sepolia RPC URL not `https:` or resolves to a private/metadata address (SSRF rules) | "This RPC address is not allowed." (never echo the URL) | DECIDED ADR-021 r6.2 |
| `M1_ENVIRONMENT_WRONG_CHAIN` | 409 | M1 | ineligible | `eth_chainId` ≠ 31337 / 11155111 on save or test | "This RPC endpoint is on a different chain." | DECIDED ADR-026 r11.3 |
| `M1_ENVIRONMENT_NAME_TAKEN` | 409 | M1 | conflict | Duplicate environment name in project | "An environment with this name exists." | PROPOSED |
| `M1_KEY_REPLACEMENT_BLOCKED` | 409 | M1 | conflict | Replace key while an attempt for that wallet is Pending or Unknown | "Wait until deployments on this wallet are finished or reconciled." | DECIDED ADR-025 r9.2 |
| `M1_KEY_REPLACEMENT_NOT_AVAILABLE` | 409 | M1 | ineligible | Replace key on Local Hardhat (account #0) | Hide the action (role/state never allows it) | DECIDED ADR-025 r9.1 (code PROPOSED) |
| `M1_WALLET_NOT_READY` | 409 | M1 | ineligible | Sepolia wallet still being generated (job pending) | "The deployer wallet is being created. Try again in a moment." | PROPOSED (ADR-016 r1.4) |
| `M1_ARTIFACT_INTEGRITY_FAILED` | 409 | M1 | ineligible | Re-hash of stored bytes ≠ recorded SHA-256 | "This artifact failed its integrity check and can't be deployed." Alert the team | DECIDED ADR-026 r9.3 |
| `M1_ARTIFACT_NOT_DEPLOYABLE` | 409 | M1 | ineligible | Artifact Kind = Test only | "Test-only contracts can't be deployed." | DECIDED ADR-026 r9.3, BR-004 |
| `M1_RPC_TIMEOUT` | 503 | M1 | (thrown) | RPC call timed out (10 s) | "The network didn't answer in time." | DECIDED ADR-016 r5.3 |
| `M1_RPC_RATE_LIMITED` | 503 | M1 | (thrown) | Provider rate limit | "The network provider is rate-limiting requests." | DECIDED ADR-016 r5.3 |
| `M1_RPC_UNREACHABLE` | 503 | M1 | (thrown) | Connection failed / refused by SSRF transport | "The network endpoint is unreachable." | DECIDED ADR-016 r5.3 |
| `M1_RPC_ERROR` | 503 | M1 | (thrown) | JSON-RPC error; `detail` carries the numeric RPC code only, URL masked | "The network returned an error." | DECIDED ADR-016 r5.3 |
| `M1_RPC_METHOD_NOT_ALLOWED` | 500 | M1 | (thrown) | A module called a method outside its purpose allow-list (bug) | Generic + correlation ID | PROPOSED (ADR-016 r5.2) |
| `M1_SANDBOX_ARGS_REJECTED` | — (in-process) | M1 | invalidInput | `RunSandbox.runTool` arguments outside the `SlitherArgs` schema | Not user-facing; run ends Execution error | PROPOSED (ADR-026 r13.2) |
| `M1_SANDBOX_PATH_REJECTED` | — | M1 | invalidInput | `readWorkspaceFile` with `..`, absolute path or symlink | Not user-facing | PROPOSED (ADR-015 r11, ADR-021 r4.2) |
| `M1_SANDBOX_FILE_TOO_LARGE` | — | M1 | invalidInput | Workspace file above 20 MB | Not user-facing; scan → Unreadable output | PROPOSED (ADR-021 r4.2) |
| `M1_SANDBOX_CLOSED` | — | M1 | conflict | Sandbox used after Cleanup | Not user-facing (bug) | PROPOSED (ADR-026 r13.2) |
| `M1_SIGNING_REFUSED` | — (worker only) | M1 | ineligible | `SignerError` with `reason: SignerRefusalCode` (§3.3). M2 ends the attempt Failed "Blocked before signing" | Attempt page: "Blocked before signing: <reason message>" | DECIDED ADR-017 r3.4 |
| `M1_SIGNER_UNAVAILABLE` | — (worker only) | M1 | (thrown) | Technical signer failure (decryption failed, key missing) → attempt Failed "Signing failed" | "Signing failed for a technical reason. The team has been notified." | DECIDED ADR-025 r3.3 |

### 2.4 M2 Deployment & Registry

| Code | HTTP | Owner | Category | Meaning / when used | Message guidance | Status / source |
|---|---|---|---|---|---|---|
| `M2_PREFLIGHT_FAILED` | 409 | M2 | ineligible | "Deploy now" preflight failed; **all** failing checks in `denialReasons` (`PreflightReason`, §3.4). Nothing is stored | List every reason; link to the fix (fund wallet, approve run…) | DECIDED ADR-025 r2.1–2.2 |
| `M2_CONSTRUCTOR_ARGS_INVALID` | 400 | M2 | invalidInput | Constructor value fails type/range/length validation; field `errors[]` per argument | Field messages | DECIDED ADR-021 r3.2 |
| `M2_REGISTRY_SYNC_NOT_FAILED` | 409 | M2 | conflict | Manual "Retry sync" on an attempt whose sync is not Sync Failed | "Registry sync is not in a failed state." | PROPOSED (ADR-025 r6.3) |
| `M2_DEPLOYMENT_OUTCOME_UNKNOWN` | 409 | M2 | outcomeUnknown | Read/command on an attempt in Unknown that needs reconciliation first | "Outcome unknown — reconciliation needed. No new deployment on this wallet until it is resolved." | DECIDED BR-019, ADR-025 r3.1 |

### 2.5 M3 Monitoring & Alerts

| Code | HTTP | Owner | Category | Meaning / when used | Message guidance | Status / source |
|---|---|---|---|---|---|---|
| `M3_WATCHER_RESUME_NOT_ALLOWED` | 409 | M3 | ineligible | Resume of a watcher paused for "Local network reset" | Hide Resume; if called: "This contract no longer exists on the local chain." | DECIDED ADR-023 r3.4 |
| `M3_REGISTRY_ENTRY_NOT_WATCHABLE` | 409 | M3 | ineligible | Add Contract for a Registry entry marked Local network reset | "This entry was reset and can't be watched." | PROPOSED |
| `M3_RULE_INVALID` | 400 | M3 | invalidInput | Rule references missing ABI member / bad condition; cannot be enabled | Field messages | DECIDED BR-015 (code PROPOSED) |
| `M3_RULE_RECIPIENT_NOT_MEMBER` | 400 | M3 | invalidInput | Named recipient is not a current project member | "Recipients must be members of this project." | DECIDED ADR-028 r5.3 (code PROPOSED) |
| `M3_ALERT_TRANSITION_NOT_ALLOWED` | 409 | M3 | conflict | Transition not in Open→Ack, Open→Resolved, Ack→Resolved, Resolved→Open | "This alert can't be changed that way." | DECIDED ADR-023 r7.1 |
| `M3_ALERT_STALE` | 409 | M3 | staleContext | Compare-and-set lost (someone else changed the alert) | "This alert was just updated. Reload to see the latest." | DECIDED ADR-023 r7.1 |
| `M3_EXPORT_TOO_LARGE` | 413 | M3 | invalidInput | Event CSV export above the row cap | "Narrow the filter to export fewer rows." | PROPOSED (cap value LATER) |
| `M3_WATCHER_SETTINGS_STALE` | 409 | M3 | staleContext | Compare-and-set lost (someone else saved watcher settings first) | "This watcher was just updated. Reload to see the latest." | PROPOSED (LATER-M3-007) |

### 2.6 M4 Security & Governance

| Code | HTTP | Owner | Category | Meaning / when used | Message guidance | Status / source |
|---|---|---|---|---|---|---|
| `M4_APPROVAL_NOT_ALLOWED` | 403 | M4 | denied | `decideRun` refused by `can()`; `denialReasons`: `ROLE_INSUFFICIENT`, `NOT_ON_APPROVER_LIST`, `SELF_APPROVAL_DISABLED`. Audited standalone as `m4.run.approval_refused` | Reason message (§3.1) | DECIDED ADR-022 r4.1-5 |
| `M4_ALREADY_DECIDED` | 409 | M4 | conflict | Second decision on a run (lost the row-lock race, or final state) — body includes the current state | "This run was already <approved/rejected> by <name>." | DECIDED ADR-022 r4.1-3, r4.5 |
| `M4_NO_APPROVAL_ENTRY` | 409 | M4 | ineligible | Decision on a run that never entered approval ("—") | Hide the buttons; if called: "This run is not waiting for approval." | PROPOSED (ADR-022 r3.2) |
| `M4_POLICY_BLOCKED` | 409 | M4 | ineligible | Decision on a run whose current evaluation is Blocked (incl. closed by reevaluation) | "Blocked by policy v<N>. It can't be approved." | DECIDED ADR-022 r4.1-4 |
| `M4_NOT_RELEASE_BRANCH` | 409 | M4 | ineligible | Decision on a non-`main` run | "Only runs on `main` can be approved." | DECIDED ADR-022 r4.1-4 |
| `M4_REASON_REQUIRED` | 400 | M4 | invalidInput | Reject without a reason (`errors[].path = 'reason'`) | "Enter a reason for rejecting." | DECIDED ADR-022 r4.1-6, AC-M4.4.F02-02 |
| `M4_RUN_NOT_APPROVED` | — (in-process) | M4 | ineligible | Reserved. C-013 `checkRunForTarget` does **not** return it: a denial is `ok({ allowed: false })` with `GateDenialReason[]` (§3.2, #457 R457-01). M2 wraps the reasons into `M2_PREFLIGHT_FAILED` | Via M2 preflight messages | DECIDED ADR-022 r8; C-013 use superseded 15 Dec 2026 (#457) |
| `M4_POLICY_INVALID` | 400 | M4 | invalidInput | Policy save fails validation | Field messages | PROPOSED |
| `M4_POLICY_VERSION_CONFLICT` | 409 | M4 | staleContext | Save based on an old `basePolicyVersionId` (LATER-M4-008 concurrency) | "The policy changed since you opened it. Reload and re-apply your change." | PROPOSED |
| `M4_POLICY_EVIDENCE_MISSING` | — (in-process) | M4 | ineligible | `evaluatePolicy` lacks evidence (no scan, missing artifact list). M1 maps it to Execution error | Run page: "Policy could not be evaluated." | DECIDED ADR-026 r2 table |
| `M4_FINDING_NOT_ACKNOWLEDGEABLE` | 409 | M4 | conflict | Acknowledge a Fixed finding | "Fixed findings can't be acknowledged." | DECIDED ADR-027 r1.4 (code PROPOSED) |

**Totals:** 11 PLATFORM, 27 M5, 35 M1, 4 M2, 7 M3, 11 M4 = **95 error codes** (checked by script against the `ErrorCode` union in `contracts.d.ts`).

---

## 3. Reason codes

### 3.1 Permission refusal reasons — `PermissionDenyReason` (DECIDED, ADR-020 rule 1.1)

Returned by `can()` as `{ allowed: false, reason }`; shown in `denialReasons`. HTTP top-level code in brackets.

| Reason | HTTP (top-level code) | When | UI message | Hide or disable (ADR-027 r5) |
|---|---|---|---|---|
| `NOT_AUTHENTICATED` | 401 (`PLATFORM_NOT_AUTHENTICATED`) | No session | "Please sign in." | — |
| `EMAIL_NOT_VERIFIED` | 403 (`M5_EMAIL_NOT_VERIFIED`) | Verification required and missing | "Verify your e-mail address to continue." | disable |
| `NOT_ORG_MEMBER` | **404** (`PLATFORM_NOT_FOUND`) | Actor not in the organization | (not found) | — |
| `NOT_PROJECT_MEMBER` | **404** (`PLATFORM_NOT_FOUND`) | Org Member without a role in the project (Owner/Admin never get this for reads, Yes* option C) | (not found) | — |
| `ROLE_INSUFFICIENT` | 403 (`M5_FORBIDDEN`) | Role does not allow the action (e.g. Owner/Admin editing environments without PM; Developer archiving) | "Your role in this project doesn't allow this." | **hide** (role can never) — except Owner/Admin read-only settings: disable with "Only the project PM can change this." |
| `NOT_ON_APPROVER_LIST` | 403 (`M4_APPROVAL_NOT_ALLOWED`) | Developer not on the run-approver list | "Only the PM and listed run approvers can approve runs." | hide |
| `SELF_APPROVAL_DISABLED` | 403 (`M4_APPROVAL_NOT_ALLOWED`) | Actor started the run and self-approval is off | "Self-approval is off for this project." | **disable** |
| `PROJECT_ARCHIVED` | 409 (`M5_PROJECT_ARCHIVED`) | Mutating action on an archived project | "This project is archived and read-only." | disable |
| `OWNER_PROTECTED` | 403 (`M5_FORBIDDEN`) | Admin removes / changes the Owner | "The organization Owner can't be removed." | hide |
| `OWNER_MUST_TRANSFER` | 403 (`M5_FORBIDDEN`) | Owner tries to leave | "Transfer ownership before leaving." | disable |
| `SOLE_PM` | 409 (`M5_SOLE_PM`) | Removal/demotion/leave of the only PM of a project | "<Name> is the only PM of <project>. Assign another PM first." | disable |
| `SYSTEM_ACTION_NOT_ALLOWED` | — (job fails, `NonRetryableJobError`) | A system component asked for an action not on its list (bug) | not user-facing | — |
| `PROJECT_NOT_FOUND` | **404** (`M5_PROJECT_NOT_FOUND`) | Tombstoned project, or not visible | (not found) | — |

### 3.2 Deployment-gate denial reasons — `GateDenialReason` (DECIDED, ADR-022 rule 8.2)

All applicable reasons are returned together. Used by M2 preflight, the M2 pre-sign re-check and the signer (copied into the signing-refused audit).

| Reason | When | UI message |
|---|---|---|
| `NO_APPROVAL_ENTRY` | Run never entered approval (not Passed, not `main`, or Blocked) | "This run is not eligible for approval." |
| `NOT_RELEASE_BRANCH` | Run branch ≠ `main` | "Only runs on `main` can be deployed." |
| `POLICY_BLOCKED` | Current evaluation Blocked (incl. closed by reevaluation) | "Blocked by policy v<N>." |
| `POLICY_EVALUATION_MISSING` | No evaluation linked | "Policy evaluation is missing for this run." |
| `APPROVAL_PENDING` | Status Pending Approval | "Waiting for approval." |
| `APPROVAL_REJECTED` | Status Rejected (incl. a rejected auto-approval) | "This run was rejected." |
| `AUTO_APPROVAL_LOCAL_ONLY` | Approved + System and target Sepolia | "Auto-approved — Local only. Sepolia needs a human approval." |

### 3.3 Signer refusal codes — `SignerRefusalCode` (DECIDED, ADR-017 rule 2.2)

Carried in `SignerError.reason` (top-level `M1_SIGNING_REFUSED`, or `M1_SIGNER_UNAVAILABLE` for the last two). Every refusal writes `m1.signer.signing_refused` standalone. The attempt ends Failed with failure reason **Blocked before signing** and this detail code, except `DECRYPTION_FAILED` / `SIGNER_UNAVAILABLE` → **Signing failed** (ADR-025 r3.3).

| Code | Signer check (ADR-017 r3.2) | Attempt result |
|---|---|---|
| `ENVIRONMENT_NOT_FOUND` | 1 — environment missing or not the attempt's | Blocked before signing |
| `ATTEMPT_NOT_AWAITING_SIGNATURE` | 1 — attempt missing, other environment, or signed tx already stored | Blocked before signing |
| `PROJECT_ARCHIVED` | 2 — lifecycle check | Blocked before signing |
| `APPROVAL_NOT_VALID` | 3 — not Approved (Pending, Rejected, none) | Blocked before signing |
| `APPROVAL_SOURCE_NOT_ALLOWED` | 3 — Approved + System for Sepolia | Blocked before signing |
| `RUN_NOT_MAIN` | 4 — branch ≠ `main` (from gate `NOT_RELEASE_BRANCH`) | Blocked before signing |
| `CHAIN_MISMATCH` | 5 — `tx.chainId` ≠ environment chain | Blocked before signing |
| `NETWORK_NOT_ALLOWED` | 5 — not Local Hardhat / Sepolia | Blocked before signing |
| `NOT_CONTRACT_CREATION` | 6 — `to` present | Blocked before signing |
| `ARTIFACT_MISMATCH` | 7 — data ≠ creation bytecode, wrong run/project, Test only, or re-hash mismatch | Blocked before signing |
| `VALUE_NOT_ALLOWED` | 8 — value > 0 on non-payable constructor | Blocked before signing |
| `GAS_LIMIT_EXCEEDED` | 8 — above cap (default: latest block gas limit, DEC-M2-007 OPEN) | Blocked before signing |
| `NONCE_MISMATCH` | 9 — nonce ≠ journaled nonce | Blocked before signing |
| `WALLET_MISMATCH` | 10 — address/generation differ or generation retired | Blocked before signing |
| `DECRYPTION_FAILED` | key decrypt failed | **Signing failed** |
| `SIGNER_UNAVAILABLE` | signer not resolvable / crashed | **Signing failed** |

### 3.4 Preflight and pre-sign re-check reasons — `PreflightReason` (PROPOSED names; checks DECIDED in ADR-025 r2.1)

Includes every `GateDenialReason` (§3.2) plus:

| Reason | Check | UI message |
|---|---|---|
| `PERMISSION_REVOKED` | Re-check: requester no longer allowed `deployment.request` (removed, role changed) | "The requester no longer has deploy rights in this project." |
| `PROJECT_ARCHIVED` | Lifecycle check | "This project is archived." |
| `RUN_NOT_PASSED` | Run outcome ≠ Passed | "Only Passed runs can be deployed." |
| `ARTIFACT_NOT_IN_RUN` | Artifact does not belong to the run/project | "This artifact doesn't belong to the selected run." |
| `ARTIFACT_NOT_DEPLOYABLE` | Kind = Test only | "Test-only contracts can't be deployed." |
| `ARTIFACT_INTEGRITY_FAILED` | Re-hash mismatch | "Artifact integrity check failed." |
| `ENVIRONMENT_NOT_IN_PROJECT` | Environment of another project | (treated as not found in HTTP) |
| `NETWORK_NOT_ALLOWED` | Not Local Hardhat / Sepolia | "Unsupported network." |
| `WRONG_CHAIN` | RPC chain ID mismatch (environment "Wrong chain") | "The environment's RPC is on the wrong chain." |
| `RPC_UNAVAILABLE` | RPC not reachable during preflight | "The network is unreachable right now." |
| `WALLET_NOT_READY` | Sepolia wallet still generating | "The deployer wallet is being created." |
| `WALLET_BUSY` | Another attempt on the same (chain, wallet) is Pending or Unknown (BR-019) | "Another deployment on this wallet is still in progress or needs reconciliation." |
| `INSUFFICIENT_BALANCE` | Balance < maximum cost (gasLimit × maxFeePerGas + value) | "Fund the deployer wallet: needs X ETH, has Y ETH." |
| `CONSTRUCTOR_ARGS_INVALID` | Constructor validation | Field messages |
| `VALUE_NOT_ALLOWED` | Value > 0 on non-payable constructor (BR-009) | "This constructor doesn't accept ETH." |
| `ESTIMATE_FAILED` | Gas estimation reverted/failed | "The deployment would fail (gas estimation failed)." |
| `GAS_LIMIT_EXCEEDED` | Estimate × 1.2 above the cap | "The deployment needs more gas than the network allows." |

On the pre-sign re-check (job), the first failing reason becomes the attempt's detail code (`BlockedBeforeSigningDetail`).

### 3.5 Run-admission reasons — `RunAdmissionReason` (DECIDED, ADR-019 r8.3)

| Reason | Top-level code | UI message |
|---|---|---|
| `QUOTA_EXCEEDED` | `M1_QUOTA_EXCEEDED` (429) | "Daily run limit reached for this organization." |
| `RUNS_DISABLED` | `M1_RUNS_DISABLED` (409) | "New runs are paused on this instance." |
| `PROJECT_ARCHIVED` | `M5_PROJECT_ARCHIVED` (409) | "This project is archived." |

**Reason totals:** 13 permission + 7 gate + 16 signer + 17 extra preflight + 3 admission (with `PROJECT_ARCHIVED` shared) = 56 entries.

---

## 4. Archive and tombstone errors at a glance (ADR-024)

| Situation | Code | Notes |
|---|---|---|
| Any write on an archived project | `M5_PROJECT_ARCHIVED` (reason `PROJECT_ARCHIVED`) | Reads still work; `project.restore` / `project.delete` allowed |
| Archive with Pending/Unknown attempt | `M5_ARCHIVE_BLOCKED_DEPLOYMENT_IN_FLIGHT` | Lists the attempts |
| Delete an Active project | `M5_PROJECT_NOT_ARCHIVED` | |
| Wrong typed confirmation | `M5_CONFIRMATION_TEXT_MISMATCH` | project or org name |
| Any read of a deleted project | `M5_PROJECT_NOT_FOUND` (404) | Never 403 |
| Org delete with Pending/Unknown attempt anywhere | `M5_ORG_DELETE_BLOCKED_DEPLOYMENT_IN_FLIGHT` | Lists the projects |
| Push to an archived/deleted project | — (no error; stored as webhook delivery result `project_archived` / `project_deleted`) | ADR-018 r3.5, ADR-024 L5 |
| Approval decision while archived | `M5_PROJECT_ARCHIVED` | Also audited as `m4.run.approval_refused` (reason `PROJECT_ARCHIVED`) |
| Signer on an archived project | `M1_SIGNING_REFUSED` / `PROJECT_ARCHIVED` | Attempt Failed "Blocked before signing" |
