# Diagram validation — second pass

The complete package contains **36 editable sources: 33 Mermaid and three PlantUML**. The former central count of 23 was only the integrated/canonical subset and omitted 13 owner-local supporting diagrams. The register now covers every physical source exactly once and retains existing IDs and paths.

| Scope | Total | Mermaid | PlantUML |
| --- | --- | --- | --- |
| Canonical integrated | 23 | 22 | 1 |
| Supporting owner-local | 13 | 11 | 2 |
| Complete package | 36 | 33 | 3 |

## Validation outcomes

- **Nine Mermaid sources passed actual Mermaid grammar parsing.** These are eight sequence diagrams and the conceptual ER diagram.
- **24 Mermaid syntax checks remain unknown:** the installed renderer/parser's DOMpurify dependency throws `TypeError: It.addHook is not a function` before flowchart/state semantic construction. This is a runtime dependency failure, not a syntax pass or established syntax defect.
- **Three PlantUML sources have no executable syntax check:** Java and Graphviz exist but no PlantUML executable/JAR is installed. Start/end delimiter checks passed; this is not equivalent to a PlantUML grammar check.
- **Zero diagrams were successfully rendered.** A local headless Chromium attempt failed with `socket() failed: Operation not permitted` in Chrome process-singleton initialization; single-process/no-zygote did not change it. No available alternate cloud shell/runtime tool was exposed. No unsafe escalation or substitute renderer success is claimed.
- **All 36 received source-level semantic review** against relevant authoritative sections and their paired views, with unresolved decisions retained. This is not a formal approved-model signoff or application test.

[Complete machine-readable register](08-Diagrams/Diagram-Register.csv) records diagram type, owner, purpose, source requirements/features, Figma relevance, canonical/supporting status, dependencies, rendering/syntax/semantic status and open decisions. [Per-source results](09-Verification/Diagram-Validation.json) cover both formats.

## Corrections applied

1. **Registry reset:** `D-M2-002` no longer finalizes `Superseded --> LocalReset`. Both this owner-local source and `D-STATE-004` explicitly reference **DEC-M2-006** for reset precedence and **DEC-M2-005** for family/version scope. PDF §6.5 p9 requires marking affected Local history reset and preserving superseded history; it does not settle a single-status precedence or orthogonal-field design. No reset immunity for superseded entries is inferred.
2. **Three actual Mermaid syntax defects:** M2 submission sequence, M3 alert-notification sequence and M4 governance sequence used unescaped semicolon/comma delimiters in message/note labels. Rephrased those delimiters without changing behavior, then verified all three now parse.
3. **Alert guards:** `D-STATE-007` now marks direct Open→Resolved and Acknowledged→Resolved guard paths PROPOSED inside the source itself; manual Reopen returns to Open, with automatic recurrence policy unresolved. No fourth stored Reopened state is created.
4. **Alert notifications:** owner-local `D-M3-03` restricts the required publish/delivery branch to a newly generated alert; the effect of grouping a repeat occurrence remains unresolved, rather than silently notifying on every evaluation.
5. **Sensitive handoff:** `D-DFD-001` labels the output consumed by M2 as immutable artifact evidence; it does not imply deployer keys or build-secret values flow into M2.
6. Synchronized adjacent integrated Markdown render blocks with edited `.mmd` files. Supporting owner-local sources are explicitly retained, not deleted as duplicates.

## Cross-model semantic assessment

| Concern | Assessment | Remaining decision |
| --- | --- | --- |
| Five modules | Ownership boundaries, not microservices | Backend packaging is still an engineering choice |
| Queue | M1 shared PostgreSQL jobs used by other owners | Exact lease/retry/atomicity contract |
| Pipeline | Exact revision, same-container Slither, cleanup on all paths | Complete execution/stage enums and cleanup failure precedence |
| Approval | Run-level, PM authority, initiator self-approval prohibited, count without duplication | Non-main review, target Not needed, concurrent aggregate decisions |
| Deployment | M2 rechecks, M1 signer only, hash separate from confirmation | Unknown timing, nonce/replacement and broadcast recovery |
| Registry | Confirmed-only entry, retained history, Local reset required | DEC-M2-005/006 family and reset precedence |
| Watchers | Current status/health separate from individual failure incident | Complete guards, lag threshold and recovery precedence |
| Indexing | Confirmed range, progress, deduplication and reorg correction | Cursor atomicity and deep reorg/alert correction |
| Alerts | Event/Transaction evidence, Open/Acknowledged/Resolved, reopen to Open | Group/window/recurrence/full role guards |
| Notifications | M5 recipients and own read state; in-app now | Publication/deduplication/repeat occurrence delivery |
| ER | Logical links only, source requirements attached | Final DDL, nullability, cardinalities and tenant constraints |

## Resumable verification work

Use a DOM-capable Mermaid runtime and PlantUML installation to render all 36 retained source paths; preserve this source-level report and record fresh results per file. Inspect rendered layout/labels after successful syntax, then review unresolved guards and cardinalities only after team decisions. Rendering cannot resolve a product ambiguity. No second Figma extraction is needed for these parser tasks.

## Per-source status

| Diagram | Source | Type | Syntax | Rendering | Canonical/supporting |
| --- | --- | --- | --- | --- | --- |
| DIA-M1-001 | [DIA-M1-001-Pipeline.mmd](02-Modules/M1-Pipeline-and-Execution/Diagrams/DIA-M1-001-Pipeline.mmd) | flowchart TD | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | SUPPORTING / owner-local view |
| DIA-M1-002 | [DIA-M1-002-Consumers.mmd](02-Modules/M1-Pipeline-and-Execution/Diagrams/DIA-M1-002-Consumers.mmd) | flowchart TD | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | SUPPORTING / owner-local view |
| D-M2-001 | [D-M2-001-Submission-and-Confirmation.mmd](02-Modules/M2-Deployment-and-Registry/Diagrams/D-M2-001-Submission-and-Confirmation.mmd) | sequenceDiagram | PASSED | RENDERING_TOOL_UNAVAILABLE | SUPPORTING / owner-local view |
| D-M2-002 | [D-M2-002-Registry-Lifecycle.mmd](02-Modules/M2-Deployment-and-Registry/Diagrams/D-M2-002-Registry-Lifecycle.mmd) | stateDiagram-v2 | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | SUPPORTING / owner-local view |
| D-M3-01 | [D-M3-01-Confirmed-Indexing.mmd](02-Modules/M3-Monitoring-Events-and-Alerts/Diagrams/D-M3-01-Confirmed-Indexing.mmd) | sequenceDiagram | PASSED | RENDERING_TOOL_UNAVAILABLE | SUPPORTING / owner-local view |
| D-M3-02 | [D-M3-02-Reorg-Recovery.mmd](02-Modules/M3-Monitoring-Events-and-Alerts/Diagrams/D-M3-02-Reorg-Recovery.mmd) | flowchart TD | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | SUPPORTING / owner-local view |
| D-M3-03 | [D-M3-03-Alert-Notification-Handling.mmd](02-Modules/M3-Monitoring-Events-and-Alerts/Diagrams/D-M3-03-Alert-Notification-Handling.mmd) | sequenceDiagram | PASSED | RENDERING_TOOL_UNAVAILABLE | SUPPORTING / owner-local view |
| DIAG-M4-001 | [DIAG-M4-001-Governance-Sequence.mmd](02-Modules/M4-Security-and-Governance/Diagrams/DIAG-M4-001-Governance-Sequence.mmd) | sequenceDiagram | PASSED | RENDERING_TOOL_UNAVAILABLE | SUPPORTING / owner-local view |
| DIAG-M4-002 | [DIAG-M4-002-Policy-and-Approval.mmd](02-Modules/M4-Security-and-Governance/Diagrams/DIAG-M4-002-Policy-and-Approval.mmd) | flowchart TD | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | SUPPORTING / owner-local view |
| DIAG-M4-003 | [DIAG-M4-003-Finding-Evidence.mmd](02-Modules/M4-Security-and-Governance/Diagrams/DIAG-M4-003-Finding-Evidence.mmd) | flowchart TD | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | SUPPORTING / owner-local view |
| M5-D01 | [M5-D01-Invitation-Acceptance.puml](02-Modules/M5-Platform-and-Access/Diagrams/M5-D01-Invitation-Acceptance.puml) | PlantUML sequence | TOOL_UNAVAILABLE | RENDERING_TOOL_UNAVAILABLE | SUPPORTING / owner-local view |
| M5-D02 | [M5-D02-Notification-Routing.puml](02-Modules/M5-Platform-and-Access/Diagrams/M5-D02-Notification-Routing.puml) | PlantUML sequence | TOOL_UNAVAILABLE | RENDERING_TOOL_UNAVAILABLE | SUPPORTING / owner-local view |
| M5-D03 | [M5-D03-Release-Evidence.mmd](02-Modules/M5-Platform-and-Access/Diagrams/M5-D03-Release-Evidence.mmd) | flowchart TD | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | SUPPORTING / owner-local view |
| D-ARC-001 | [D-ARC-001.mmd](08-Diagrams/Architecture/D-ARC-001.mmd) | flowchart TD | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
| D-ARC-002 | [D-ARC-002.mmd](08-Diagrams/Architecture/D-ARC-002.mmd) | flowchart TD | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
| D-ARC-003 | [D-ARC-003.mmd](08-Diagrams/Architecture/D-ARC-003.mmd) | flowchart TD | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
| D-DFD-001 | [D-DFD-001.mmd](08-Diagrams/Architecture/D-DFD-001.mmd) | flowchart TD | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
| D-DATA-001 | [D-DATA-001.mmd](08-Diagrams/Data/D-DATA-001.mmd) | erDiagram | PASSED | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
| D-STATE-001 | [D-STATE-001.mmd](08-Diagrams/State-Machines/D-STATE-001.mmd) | stateDiagram-v2 | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
| D-STATE-002 | [D-STATE-002.mmd](08-Diagrams/State-Machines/D-STATE-002.mmd) | stateDiagram-v2 | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
| D-STATE-003 | [D-STATE-003.mmd](08-Diagrams/State-Machines/D-STATE-003.mmd) | stateDiagram-v2 | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
| D-STATE-004 | [D-STATE-004.mmd](08-Diagrams/State-Machines/D-STATE-004.mmd) | stateDiagram-v2 | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
| D-STATE-005 | [D-STATE-005.mmd](08-Diagrams/State-Machines/D-STATE-005.mmd) | stateDiagram-v2 | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
| D-STATE-006 | [D-STATE-006.mmd](08-Diagrams/State-Machines/D-STATE-006.mmd) | stateDiagram-v2 | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
| D-STATE-007 | [D-STATE-007.mmd](08-Diagrams/State-Machines/D-STATE-007.mmd) | stateDiagram-v2 | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
| D-STATE-008 | [D-STATE-008.mmd](08-Diagrams/State-Machines/D-STATE-008.mmd) | flowchart TD | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
| D-STATE-009 | [D-STATE-009.mmd](08-Diagrams/State-Machines/D-STATE-009.mmd) | flowchart TD | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
| D-SYS-001 | [D-SYS-001.mmd](08-Diagrams/System/D-SYS-001.mmd) | flowchart TD | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
| D-SYS-002 | [D-SYS-002.mmd](08-Diagrams/System/D-SYS-002.mmd) | flowchart TD | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
| D-SEQ-001 | [D-SEQ-001.mmd](08-Diagrams/UML/D-SEQ-001.mmd) | sequenceDiagram | PASSED | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
| D-SEQ-002 | [D-SEQ-002.mmd](08-Diagrams/UML/D-SEQ-002.mmd) | sequenceDiagram | PASSED | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
| D-SEQ-003 | [D-SEQ-003.mmd](08-Diagrams/UML/D-SEQ-003.mmd) | sequenceDiagram | PASSED | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
| D-SEQ-004 | [D-SEQ-004.mmd](08-Diagrams/UML/D-SEQ-004.mmd) | sequenceDiagram | PASSED | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
| D-UML-001 | [D-UML-001.puml](08-Diagrams/UML/D-UML-001.puml) | PlantUML use case | TOOL_UNAVAILABLE | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
| D-FLOW-001 | [D-FLOW-001.mmd](08-Diagrams/Workflows/D-FLOW-001.mmd) | flowchart TD | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
| D-NAV-001 | [D-NAV-001.mmd](08-Diagrams/Workflows/D-NAV-001.mmd) | flowchart TD | BLOCKED_RUNTIME_DOM | RENDERING_TOOL_UNAVAILABLE | CANONICAL / integrated view |
