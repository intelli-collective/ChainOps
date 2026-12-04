# Onboarding and project establishment

**Source:** SPEC-CONFIRMED §§3–5,9.1–9.5 pp3–6,17–18. **Actors:** new/existing identity, Org Owner/Admin, invited member. **Goal:** establish an authorized project with repository/configuration and first exact-commit run.

1. M5 validates registration fields, hashes password and stores terms acceptance; sign-in verifies the stored hash. Password-reset token delivery is required current functionality, independently of future notification email.
2. Create an organization with unique slug and Owner membership, or sign in/create account and explicitly accept an email-bound invitation. Pending invitation grants no access. Organization selection never substitutes for backend authorization.
3. Org Owner/Admin uses M1 GitHub App card inside M5 Integrations; GitHub grants repositories and returns installation ID. Missing grant goes through Configure on GitHub. No personal token/source mirror is stored.
4. M5 project wizard collects Details → M1 Repository → M1 Pipeline → invitations with PM/Developer roles → Review. Repository selection has no branch picker. Project creation authority remains Owner/Admin; conflicting Developer wording is unresolved.
5. M5 persists project/context, lands on dashboard, requests M1 initial manual run on latest main commit attributed to creator. Creator project-role assignment and atomic first-run handoff are unresolved.
6. M1 configures Local Hardhat/Sepolia environments and generated wallets (Local built-in account exception); user may fund later. M4 project release policy is versioned. Raw deployer keys never enter a run.

**Data:** M5 identity/org/project/membership/invitation; M1 installation/repository/config/environment/run. **Success:** scoped dashboard and first run. **Errors:** invalid credential/slug/invitation, missing repository grant, unauthorized creation or failed first-run enqueue require explicit error/recovery; no partial persistence transaction is invented. Project-created/member-invited audit events go through M5; no welcome notification event is added.

See detailed FLOW-M5-002–014 and FLOW-M1-001–003 in owner [workflow index](Workflow-Index.md). PROPOSED: test crash between project persistence and initial enqueue with a documented reconciliation mechanism before integration.
