# M5.2 — Identity and account

Evidence: **SPEC-CONFIRMED** statements refer to the updated 24-page November 18, 2026 specification. **DERIVED**, **PROPOSED**, **UNRESOLVED** are marked where used. Infrastructure/storage failure cases are DERIVED engineering implications unless the source names them; exact error messages and recovery contracts remain UNRESOLVED. Ordered backend steps restate required behavior and do not finalize transport/schema. No implementation code was inspected. Figma is design evidence only.

Establish an individual identity, recover account access and maintain own details.

## Functional boundary and dependencies

This capability remains under M5 ownership. Owned records: password_reset_tokens, users. Inputs and module dependencies are specified per feature; consumers use shared authorized contracts rather than duplicating persistence.

## Features

- M5.2.F01 — Create account: PARTIALLY DEFINED
- M5.2.F02 — Sign in: PARTIALLY DEFINED
- M5.2.F03 — Recover password: PARTIALLY DEFINED
- M5.2.F04 — Profile, own account settings and sign out: PARTIALLY DEFINED

## M5.2.F01 — Create account

| Specification field | Definition |
|---|---|
| 1. Feature ID and name | M5.2.F01 — Create account |
| 2. Purpose | Create a validated individual identity. |
| 3. User problem solved | A new teammate needs an account before membership can grant project access. |
| 4. Intended actor / role | New user |
| 5. Entry point | Create an account |
| 6. Preconditions | User is registering a new identity |
| 7. Trigger | Submit account form |
| 8. Inputs | Full name; email; password; acceptance of terms and privacy policy |
| 9. Validation | Email unique; password at least 8 characters with a number and symbol; acceptance required; hash before saving |
| 10. Business rules | Plaintext password is not the stored identity credential |
| 11. Main execution flow | Validate submitted fields; reject invalid input; hash password; store identity and acceptance evidence; continue to first-time organization setup as applicable |
| 12. Alternative flows | Invited user creates an account before accepting the invitation |
| 13. Failure conditions | Duplicate email; insufficient password; missing acceptance; storage failure |
| 14. Outputs | Account identity |
| 15. Data created / modified | users |
| 16. UI behavior | Show registration fields and validation; error text beyond wrong credentials is unspecified; observed design evidence is listed in the module UI specification. |
| 17. Backend responsibility | Enforce the same validations server-side and store password_hash |
| 18. Required authorization | Creation is a public identity operation; does not itself grant organization/project membership |
| 19. Notifications | No account verification or welcome event specified |
| 20. Audit implications | Account-created audit event is not listed in §10.3; do not silently require it |
| 21. Related entities | users |
| 22. Cross-module interactions | Invitation acceptance is a distinct subsequent operation; organization setup follows for new users |
| 23. Related Figma frames/components | `5266:41144` 03 · M5 · signup; `5266:41207` 03 · M5 · signup; FIGMA-OBSERVED design evidence only. |
| 24. Source evidence | Updated specification §9.2, §11; PDF pp. 17, 20; classification SPEC-CONFIRMED unless the individual claim is marked otherwise |
| 25. Acceptance criteria | Duplicate email is refused.; Passwords below eight characters or lacking a number or symbol are refused.; Stored credential is hashed; terms acceptance is represented.; An invitation still grants no access until accepted. |
| 26. Unresolved details | Email normalization, password hash algorithm, terms versioning, session creation and verification policy. |

Readiness: **PARTIALLY DEFINED**. Related workflow: `FLOW-M5-002`. Required capability contracts: `IF-M5-002`.

## M5.2.F02 — Sign in

| Specification field | Definition |
|---|---|
| 1. Feature ID and name | M5.2.F02 — Sign in |
| 2. Purpose | Authenticate an existing individual. |
| 3. User problem solved | An existing teammate needs access to their authorized workspaces using their own credentials. |
| 4. Intended actor / role | Existing user |
| 5. Entry point | Sign in |
| 6. Preconditions | Stored account exists |
| 7. Trigger | Submit credentials |
| 8. Inputs | Email and password |
| 9. Validation | Compare submitted password with stored password hash |
| 10. Business rules | Wrong credentials show an error; authentication does not expand membership |
| 11. Main execution flow | Receive credentials; locate identity; verify password hash; establish authenticated access according to the chosen authentication mechanism |
| 12. Alternative flows | Invitation flow signs in before acceptance |
| 13. Failure conditions | Wrong credentials; account lookup/storage/authentication mechanism failure |
| 14. Outputs | Authenticated identity; error on failure |
| 15. Data created / modified | users |
| 16. UI behavior | Email/password form; wrong-credential error required; observed design evidence is listed in the module UI specification. |
| 17. Backend responsibility | Verify credential and provide authenticated identity for M5 authorization |
| 18. Required authorization | Only valid credentials authenticate the user |
| 19. Notifications | None specified |
| 20. Audit implications | Sign-in audit event is not explicitly required |
| 21. Related entities | users |
| 22. Cross-module interactions | All modules consume the resulting identity through shared authorization |
| 23. Related Figma frames/components | `5266:41080` 02 · M5 · signin; `5266:45643` 02 · M5 · signin · password visible; FIGMA-OBSERVED design evidence only. |
| 24. Source evidence | Updated specification §9.2, §11; PDF pp. 17, 20; classification SPEC-CONFIRMED unless the individual claim is marked otherwise |
| 25. Acceptance criteria | Correct credentials authenticate.; Wrong credentials show an error.; Authentication alone does not expose organizations the user has not joined. |
| 26. Unresolved details | Session versus token mechanism, expiry, throttling, credential-error specificity and sign-in recovery details. |

Readiness: **PARTIALLY DEFINED**. Related workflow: `FLOW-M5-003`. Required capability contracts: `IF-M5-003`.

## M5.2.F03 — Recover password

| Specification field | Definition |
|---|---|
| 1. Feature ID and name | M5.2.F03 — Recover password |
| 2. Purpose | Recover account access with a scoped single-use link. |
| 3. User problem solved | A user who forgot a password needs a secure way back into their account. |
| 4. Intended actor / role | Account holder |
| 5. Entry point | Reset password |
| 6. Preconditions | User can receive the reset link for their email |
| 7. Trigger | Request link; submit new password through link |
| 8. Inputs | Email; secure token; new password |
| 9. Validation | Token is secure, time-limited and invalidated after use; token_hash, expires_at and used_at are baseline fields |
| 10. Business rules | Reset email is current required behavior, despite general notification email being later scope |
| 11. Main execution flow | Accept email; create secure time-limited reset token; send link; user opens link; validate token; replace password hash; invalidate token |
| 12. Alternative flows | Invalid/expired/used token must not complete a reset (DERIVED from token validity requirement) |
| 13. Failure conditions | Email delivery failure; expired token; replay; storage failure |
| 14. Outputs | Password changed once for valid reset |
| 15. Data created / modified | users; password_reset_tokens |
| 16. UI behavior | Request-email, link-entry and new-password states required; precise confirmations and expiry messages unspecified; observed design evidence is listed in the module UI specification. |
| 17. Backend responsibility | Generate and validate reset token; hash new credential; prevent token reuse |
| 18. Required authorization | Possession of a valid token authorizes the reset; exact token-to-account checks require contract design |
| 19. Notifications | Reset link is sent by email; delivery provider is unresolved |
| 20. Audit implications | No reset audit event explicitly listed |
| 21. Related entities | users; password_reset_tokens |
| 22. Cross-module interactions | External reset email transport is needed independently of optional later notification email |
| 23. Related Figma frames/components | `5266:45691` 03 · Reset password; `5266:45705` 04 · Reset confirmation; FIGMA-OBSERVED design evidence only. |
| 24. Source evidence | Updated specification §9.2, §11; PDF pp. 17, 20; classification SPEC-CONFIRMED unless the individual claim is marked otherwise |
| 25. Acceptance criteria | A valid unexpired token supports reset.; The same token cannot be used twice.; Expired tokens do not authorize password replacement.; Stored token is represented by token_hash in the baseline model. |
| 26. Unresolved details | Provider and delivery setup, token lifetime, token format, invalid-token UI, whether new password repeats registration policy, and account-enumeration behavior. |

Readiness: **PARTIALLY DEFINED**. Related workflow: `FLOW-M5-004`. Required capability contracts: `IF-M5-004`.

## M5.2.F04 — Profile, own account settings and sign out

| Specification field | Definition |
|---|---|
| 1. Feature ID and name | M5.2.F04 — Profile, own account settings and sign out |
| 2. Purpose | Maintain own identity details and end authenticated access. |
| 3. User problem solved | A user needs to correct personal details and leave a shared or personal session. |
| 4. Intended actor / role | Authenticated user |
| 5. Entry point | Profile/account settings |
| 6. Preconditions | Signed in |
| 7. Trigger | View or save own details; sign out |
| 8. Inputs | Own account details; exact editable fields unspecified |
| 9. Validation | Changes are restricted to own account; exact field validation not defined |
| 10. Business rules | A user can view and edit own details and sign out |
| 11. Main execution flow | Load own details; accept supported edits; save; sign out when requested |
| 12. Alternative flows | User leaves the form without submitting; cancellation semantics undefined |
| 13. Failure conditions | Unauthorized account edit; invalid data once validation is agreed; persistence failure |
| 14. Outputs | Own profile update; ended authenticated access |
| 15. Data created / modified | users |
| 16. UI behavior | Profile/account UI; exact fields, confirmation and loading states undefined; observed design evidence is listed in the module UI specification. |
| 17. Backend responsibility | Return and update only the authenticated user record; invalidate authentication on sign out using chosen mechanism |
| 18. Required authorization | Own-account scope |
| 19. Notifications | None specified |
| 20. Audit implications | No profile-edit or sign-out audit event explicitly listed |
| 21. Related entities | users |
| 22. Cross-module interactions | Other modules obtain updated identity via M5; no domain ownership transfer |
| 23. Related Figma frames/components | `5266:46302` ChainOps / Profile / Popup; FIGMA-OBSERVED design evidence only. |
| 24. Source evidence | Updated specification §9.2; PDF pp. 17; classification SPEC-CONFIRMED unless the individual claim is marked otherwise |
| 25. Acceptance criteria | Users can view/edit their own supported details.; An edit targeting another account is refused.; Sign out ends authenticated access. |
| 26. Unresolved details | Editable fields, email-change verification, credential-change flow and sign-out session scope. |

Readiness: **PARTIALLY DEFINED**. Related workflow: `FLOW-M5-005`. Required capability contracts: `IF-M5-005`.
