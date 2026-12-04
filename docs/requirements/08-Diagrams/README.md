# Engineering diagram index

| ID | Title | Scope | Document |
| --- | --- | --- | --- |
| D-SYS-001 | System context | External actors, source and blockchain boundaries | [View](System/D-SYS-001.md) |
| D-ARC-001 | Runtime containers and execution isolation | Compose roles and worker trust boundary | [View](Architecture/D-ARC-001.md) |
| D-ARC-002 | Module dependency contracts | Producer-consumer relationships | [View](Architecture/D-ARC-002.md) |
| D-SYS-002 | Functional decomposition | Capability groups rather than screen numbering | [View](System/D-SYS-002.md) |
| D-UML-001 | Use-case responsibilities | Human goals and permission boundaries | [View](UML/D-UML-001.md) |
| D-FLOW-001 | Pipeline stages and failure exit | Mandatory cleanup after every path | [View](Workflows/D-FLOW-001.md) |
| D-SEQ-001 | Webhook and run ownership | Quick validated ingress and background execution | [View](UML/D-SEQ-001.md) |
| D-SEQ-002 | Deployment signing and confirmation | Recheck before key use and confirmed-only Registry | [View](UML/D-SEQ-002.md) |
| D-SEQ-003 | Confirmed event indexing and recovery | Checkpoint integrity and reorg reconciliation | [View](UML/D-SEQ-003.md) |
| D-SEQ-004 | Activity alert and recipient delivery | Rule evidence, occurrence grouping and M5 inbox | [View](UML/D-SEQ-004.md) |
| D-STATE-001 | Run execution versus outcome | Small confirmed execution fragment | [View](State-Machines/D-STATE-001.md) |
| D-STATE-002 | Run approval fragment | Human decisions kept independent of run outcome | [View](State-Machines/D-STATE-002.md) |
| D-STATE-003 | Deployment resolution | Submitted is separate from confirmation | [View](State-Machines/D-STATE-003.md) |
| D-STATE-004 | Registry history | Supersession and Local reset are distinct triggers | [View](State-Machines/D-STATE-004.md) |
| D-STATE-005 | Watcher control and connection fragment | User pause versus unexpected disconnection | [View](State-Machines/D-STATE-005.md) |
| D-STATE-006 | Individual watcher failure | Recovery tracked independently of current watcher | [View](State-Machines/D-STATE-006.md) |
| D-STATE-007 | Activity alert handling | Awareness, handling and recurrence | [View](State-Machines/D-STATE-007.md) |
| D-STATE-008 | Finding presence comparison | Successful later scan versus risk acknowledgement | [View](State-Machines/D-STATE-008.md) |
| D-STATE-009 | Policy result independence | Versioned decision values and evidence | [View](State-Machines/D-STATE-009.md) |
| D-DATA-001 | Conceptual lifecycle ER relationships | Owner records and traceability links | [View](Data/D-DATA-001.md) |
| D-ARC-003 | Deployment model | Same code and configuration per installation | [View](Architecture/D-ARC-003.md) |
| D-DFD-001 | Sensitive data flow | Key versus build-secret separation | [View](Architecture/D-DFD-001.md) |
| D-NAV-001 | Navigation architecture | Confirmed functional surfaces versus observed routes | [View](Workflows/D-NAV-001.md) |

Each figure has editable Mermaid or PlantUML and a scope/evidence statement. Partial confirmed state models are explicitly partial; unresolved transitions are not silently completed.
