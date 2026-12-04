# Workflow index

FLOW-SYS-001 integrates the owner workflows below. Each module document states actors, preconditions, triggers, data, source evidence, alternatives and failures. These are required behavior contracts, not executed implementation traces.

| Workflow ID | Objective | Owner | Detailed document |
| --- | --- | --- | --- |
| FLOW-M1-001 | Connect organization source and select repository | M1 | [Workflows](../02-Modules/M1-Pipeline-and-Execution/Workflows.md) |
| FLOW-M1-002 | Configure a versioned run environment | M1 | [Workflows](../02-Modules/M1-Pipeline-and-Execution/Workflows.md) |
| FLOW-M1-003 | Trigger an immutable exact-commit run | M1 | [Workflows](../02-Modules/M1-Pipeline-and-Execution/Workflows.md) |
| FLOW-M1-004 | Execute, observe and finalize CI | M1 | [Workflows](../02-Modules/M1-Pipeline-and-Execution/Workflows.md) |
| FLOW-M1-005 | Preserve and consume artifact provenance | M1 | [Workflows](../02-Modules/M1-Pipeline-and-Execution/Workflows.md) |
| FLOW-M1-006 | Configure environment and sign deployment | M1 | [Workflows](../02-Modules/M1-Pipeline-and-Execution/Workflows.md) |
| FLOW-M1-007 | Lease and recover shared background work | M1 | [Workflows](../02-Modules/M1-Pipeline-and-Execution/Workflows.md) |
| FLOW-M2-001 | Prepare a deployment | M2 | [Workflows](../02-Modules/M2-Deployment-and-Registry/Workflows.md) |
| FLOW-M2-002 | Execute submission | M2 | [Workflows](../02-Modules/M2-Deployment-and-Registry/Workflows.md) |
| FLOW-M2-003 | Confirm or reconcile | M2 | [Workflows](../02-Modules/M2-Deployment-and-Registry/Workflows.md) |
| FLOW-M2-004 | Inspect/repeat a deployment attempt | M2 | [Workflows](../02-Modules/M2-Deployment-and-Registry/Workflows.md) |
| FLOW-M2-005 | Register confirmed identity and maintain history | M2 | [Workflows](../02-Modules/M2-Deployment-and-Registry/Workflows.md) |
| FLOW-M2-006 | Inspect contract provenance and runtime context | M2 | [Workflows](../02-Modules/M2-Deployment-and-Registry/Workflows.md) |
| FLOW-M3-001 | Configure monitoring | M3 | [Workflows](../02-Modules/M3-Monitoring-Events-and-Alerts/Workflows.md) |
| FLOW-M3-002 | Poll, index and recover | M3 | [Workflows](../02-Modules/M3-Monitoring-Events-and-Alerts/Workflows.md) |
| FLOW-M3-003 | Read monitoring overview | M3 | [Workflows](../02-Modules/M3-Monitoring-Events-and-Alerts/Workflows.md) |
| FLOW-M3-004 | Investigate/export events | M3 | [Workflows](../02-Modules/M3-Monitoring-Events-and-Alerts/Workflows.md) |
| FLOW-M3-005 | Review monitoring failure | M3 | [Workflows](../02-Modules/M3-Monitoring-Events-and-Alerts/Workflows.md) |
| FLOW-M3-006 | Configure an Event/Transaction rule | M3 | [Workflows](../02-Modules/M3-Monitoring-Events-and-Alerts/Workflows.md) |
| FLOW-M3-007 | Evaluate and handle an alert | M3 | [Workflows](../02-Modules/M3-Monitoring-Events-and-Alerts/Workflows.md) |
| FLOW-M4-001 | Analyze a run and preserve scan evidence | M4 | [Workflows](../02-Modules/M4-Security-and-Governance/Workflows.md) |
| FLOW-M4-002 | Compare findings and accept risk | M4 | [Workflows](../02-Modules/M4-Security-and-Governance/Workflows.md) |
| FLOW-M4-003 | Configure and evaluate policy | M4 | [Workflows](../02-Modules/M4-Security-and-Governance/Workflows.md) |
| FLOW-M4-004 | Review and decide a run | M4 | [Workflows](../02-Modules/M4-Security-and-Governance/Workflows.md) |
| FLOW-M4-005 | Supply governance gate and platform evidence | M4 | [Workflows](../02-Modules/M4-Security-and-Governance/Workflows.md) |
| FLOW-M5-001 | Public product pages | M5 | [Workflows](../02-Modules/M5-Platform-and-Access/Workflows.md) |
| FLOW-M5-002 | Create account | M5 | [Workflows](../02-Modules/M5-Platform-and-Access/Workflows.md) |
| FLOW-M5-003 | Sign in | M5 | [Workflows](../02-Modules/M5-Platform-and-Access/Workflows.md) |
| FLOW-M5-004 | Recover password | M5 | [Workflows](../02-Modules/M5-Platform-and-Access/Workflows.md) |
| FLOW-M5-005 | Profile, own account settings and sign out | M5 | [Workflows](../02-Modules/M5-Platform-and-Access/Workflows.md) |
| FLOW-M5-006 | Create organization | M5 | [Workflows](../02-Modules/M5-Platform-and-Access/Workflows.md) |
| FLOW-M5-007 | Select organizations and isolate resources | M5 | [Workflows](../02-Modules/M5-Platform-and-Access/Workflows.md) |
| FLOW-M5-008 | Manage organization details and integration shell | M5 | [Workflows](../02-Modules/M5-Platform-and-Access/Workflows.md) |
| FLOW-M5-009 | Create project through five-step setup | M5 | [Workflows](../02-Modules/M5-Platform-and-Access/Workflows.md) |
| FLOW-M5-010 | Manage project settings and governance controls | M5 | [Workflows](../02-Modules/M5-Platform-and-Access/Workflows.md) |
| FLOW-M5-011 | Delete project with confirmation | M5 | [Workflows](../02-Modules/M5-Platform-and-Access/Workflows.md) |
| FLOW-M5-012 | Fixed roles and shared backend authorization | M5 | [Workflows](../02-Modules/M5-Platform-and-Access/Workflows.md) |
| FLOW-M5-013 | Invite and accept memberships | M5 | [Workflows](../02-Modules/M5-Platform-and-Access/Workflows.md) |
| FLOW-M5-014 | Manage members and fixed role assignments | M5 | [Workflows](../02-Modules/M5-Platform-and-Access/Workflows.md) |
| FLOW-M5-015 | Aggregate authorized project dashboard | M5 | [Workflows](../02-Modules/M5-Platform-and-Access/Workflows.md) |
| FLOW-M5-016 | Route module events to in-app notifications | M5 | [Workflows](../02-Modules/M5-Platform-and-Access/Workflows.md) |
| FLOW-M5-017 | Notification bell, popup and inbox | M5 | [Workflows](../02-Modules/M5-Platform-and-Access/Workflows.md) |
| FLOW-M5-018 | Record shared cross-module audit events | M5 | [Workflows](../02-Modules/M5-Platform-and-Access/Workflows.md) |
| FLOW-M5-019 | Search audit trail and follow evidence | M5 | [Workflows](../02-Modules/M5-Platform-and-Access/Workflows.md) |
| FLOW-M5-020 | Compose and export release evidence report | M5 | [Workflows](../02-Modules/M5-Platform-and-Access/Workflows.md) |

[Integrated lifecycle](Pipeline-Lifecycle.md) · [Onboarding](Onboarding.md) · [Governance](Security-and-Approval.md) · [Deployment](Deployment-and-Registry.md) · [Monitoring](Monitoring-and-Alerts.md) · [Recovery](Failure-and-Recovery.md)
