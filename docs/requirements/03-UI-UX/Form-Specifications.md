# Form specifications — reviewed

The original 57 input candidates and FIELD IDs are preserved, and 10 Add environment fields (FIELD-058 to FIELD-067) were added on 2026-11-19 because the original heuristic missed their non-standard input component; all are in [field inventory](Form-Field-Inventory.csv). Adjacent labels are resolved from source sibling order rather than treating example values as defaults. Requiredness is confirmed only where the source establishes it, derived where execution necessarily needs the value, and otherwise explicitly unresolved. Hidden input candidates remain hidden design evidence.

[Reusable action contracts](Action-Behavior-Contracts.md) define submit/authorization/effect/recovery per operation. [Supplemental contracts](Supplemental-Form-Contracts.csv) cover required field families not captured by the original Input-component heuristic; no node IDs are fabricated.

## FORM-TERMS — Registration

| Aspect | Contract |
| --- | --- |
| fields | Acceptance of terms and privacy policy |
| types | Boolean acceptance |
| requiredness | Required |
| defaults | No default specified |
| validation | Must accept before creating account |
| backend | M5 users.terms_accepted_at; hash credential before save |
| source | §9.2 p17 |
| node_binding | Family-level source requirement, not a fabricated Figma node; use actual Form-Field-Inventory and action binding files |
| submit_error_loading | Server validates before mutation; exact loading/error messages and cancel/draft persistence UNRESOLVED. PROPOSED pending/submission feedback pattern lives in action contracts. |

## FORM-ENV — Environment

| Aspect | Contract |
| --- | --- |
| fields | Name; network; RPC; filled chain ID; explorer; confirmations; deploy rule; wallet |
| types | Mixed config; RPC secret |
| requiredness | Fields listed; exact nullability not fully specified |
| defaults | Local Hardhat: built-in hardhat-node RPC (read-only), Hardhat account #0, approved run required (human, or automatic when the PM has turned off "Require human approval" — Local only; BR-022), 1 confirmation. Sepolia: generated wallet (balance starts at 0), human-approved runs only, 2 confirmations (Updated Dec 2026 — RC-09, E-0221; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| validation | Only supported networks; no key import/display; zero funds accepted; below 0.02 ETH warning; Replace key only for generated (Sepolia) wallets |
| backend | M1 encrypted environment/wallet; only M2 worker may call signer |
| source | §5.6 p7; §10.1 p19 |
| node_binding | Fields FIELD-058 to FIELD-067 on 5569:12758 (added 2026-11-19); FIELD-065 (import key) is invalid |
| submit_error_loading | Server validates before mutation; exact loading/error messages and cancel/draft persistence UNRESOLVED. PROPOSED pending/submission feedback pattern lives in action contracts. |

## FORM-POLICY — Release policy

| Aspect | Contract |
| --- | --- |
| fields | Versioned rules |
| types | Typed policy structure UNRESOLVED |
| requiredness | Rules need agreed evaluator grammar |
| defaults | No finalized default rule set |
| validation | Examples compile/tests/high-block/medium-review; do not adopt sample coverage threshold |
| backend | M4 release_policies and policy_results; PM authority |
| source | §8.3 p16 |
| node_binding | Family-level source requirement, not a fabricated Figma node; use actual Form-Field-Inventory and action binding files |
| submit_error_loading | Server validates before mutation; exact loading/error messages and cancel/draft persistence UNRESOLVED. PROPOSED pending/submission feedback pattern lives in action contracts. |

## FORM-REVIEW — Run review

| Aspect | Contract |
| --- | --- |
| fields | Approve note; Reject reason |
| types | Text |
| requiredness | Approve note optional; Reject reason required |
| defaults | No default specified |
| validation | PM or listed Developer; self-approval off unless enabled; one decision per run; exact note limits unresolved (Updated Dec 2026 — RC-02/RC-03, E-0145; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| backend | M4 approvals, M5 audit/author notifications |
| source | §8.4 p16; §3 p4 |
| node_binding | Family-level source requirement, not a fabricated Figma node; use actual Form-Field-Inventory and action binding files |
| submit_error_loading | Server validates before mutation; exact loading/error messages and cancel/draft persistence UNRESOLVED. PROPOSED pending/submission feedback pattern lives in action contracts. |

## FORM-RULE — Alert rule

| Aspect | Contract |
| --- | --- |
| fields | Type; severity; name; description; Registry target; condition; ABI event/function; operator; threshold; window; In-app; enabled |
| types | Enums, refs, numeric/typed params |
| requiredness | Required condition parameters before enabling; exact name/description requiredness unspecified |
| defaults | No threshold/window/count defaults; channel In-app current |
| validation | Event/Transaction; Critical/Warning/Info; validate ABI and condition; exact units/operator/window grammar open |
| backend | M3 rules; Event uses logs, Transaction needs transactions/receipts/calls/traces |
| source | §7.5 pp13–14 |
| node_binding | Family-level source requirement, not a fabricated Figma node; use actual Form-Field-Inventory and action binding files |
| submit_error_loading | Server validates before mutation; exact loading/error messages and cancel/draft persistence UNRESOLVED. PROPOSED pending/submission feedback pattern lives in action contracts. |

## FORM-GOV — Project governance

| Aspect | Contract |
| --- | --- |
| fields | Allow self-approval; run-approver list (Developer toggles) (Updated Dec 2026 — RC-02, E-0146; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| types | Boolean; per-Developer Boolean (Updated Dec 2026 — RC-02, E-0147; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| requiredness | None required; PM always approves (Updated Dec 2026 — RC-03, E-0148; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| defaults | Allow self-approval off; no Developers on the approver list (Updated Dec 2026 — RC-03, E-0149; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| validation | Only the PM can save; one decision per run in MVP; pending-run setting effects open (Updated Dec 2026 — RC-03, E-0150; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| backend | M5 projects; M4 gate; audited self-approval use |
| source | §3 p4; §9.4 p17; §12 p22 |
| node_binding | Family-level source requirement, not a fabricated Figma node; use actual Form-Field-Inventory and action binding files |
| submit_error_loading | Server validates before mutation; exact loading/error messages and cancel/draft persistence UNRESOLVED. PROPOSED pending/submission feedback pattern lives in action contracts. |

## FORM-VARS — Build variables

| Aspect | Contract |
| --- | --- |
| fields | Name; value; secret flag |
| types | Key/value with secret handling |
| requiredness | Exact requiredness/grammar/size unresolved |
| defaults | is_secret default unresolved |
| validation | Build-only; mask values/logs; RPC/private key not build vars; variables go into the whole run container, so there is no per-stage scope ('Used by' is not stored); a Secret value cannot be viewed again after saving |
| backend | M1 environment_variables; no decrypt into untrusted run for deployer keys |
| source | §5.2 p6; §5.6 p7 |
| node_binding | Triggers 5581:12839 (+ Add variable) and Edit → rows on 5266:41746; no form frame yet (GAP-M1-036); action ACT-M1-009 |
| submit_error_loading | Server validates before mutation; exact loading/error messages and cancel/draft persistence UNRESOLVED. PROPOSED pending/submission feedback pattern lives in action contracts. |

## FORM-DELETE — Project deletion

| Aspect | Contract |
| --- | --- |
| fields | Confirmation intent; design typed project name |
| types | Confirmed intent; exact typed-name policy not specified by PDF |
| requiredness | Confirmation required |
| defaults | No default confirmed intent |
| validation | Execution BLOCKED until history-preserving deletion semantics agreed |
| backend | M5 project deletion and shared audit; no inferred cascading loss |
| source | §9.4 p17; §5.4 p7 |
| node_binding | Family-level source requirement, not a fabricated Figma node; use actual Form-Field-Inventory and action binding files |
| submit_error_loading | Server validates before mutation; exact loading/error messages and cancel/draft persistence UNRESOLVED. PROPOSED pending/submission feedback pattern lives in action contracts. |

## FORM-RESET — Password reset completion

| Aspect | Contract |
| --- | --- |
| fields | Secure time-limited token; new password |
| types | Secret token/password |
| requiredness | Valid unused token; exact new-password policy application unresolved |
| defaults | Token lifetime unspecified |
| validation | Invalid/used/expired token must not authorize reset (DERIVED); token invalidated after use |
| backend | M5 password_reset_tokens + password_hash; required reset delivery separate from future notification email |
| source | §9.2 p17 |
| node_binding | Family-level source requirement, not a fabricated Figma node; use actual Form-Field-Inventory and action binding files |
| submit_error_loading | Server validates before mutation; exact loading/error messages and cancel/draft persistence UNRESOLVED. PROPOSED pending/submission feedback pattern lives in action contracts. |

UNRESOLVED UI decisions include exact validation timing beyond ABI as-you-type checks, error copy, focus, timeout, dirty-form cancellation, session handling and form-specific loading. No global requiredness, date format, number range or password token lifetime is invented.
