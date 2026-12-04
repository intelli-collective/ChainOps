# Stakeholders and actors

SPEC-CONFIRMED (§3 pp3–4): organization Owner/Admin manage organization membership/settings/projects/GitHub; Member belongs to an organization and only works in assigned projects. Project PM and Developer are per-project roles. PM performs security review/approval/operations; a PM who initiated a run cannot approve that same run, so another authorized PM must approve. A solo developer is Owner plus PM. Organization roles do not automatically confer PM status; the permission-matrix settings row creates an explicit clarification item.

System actors: backend authorization, background worker/jobqueue, isolated run container, GitHub App/webhook/API, Local Hardhat/Sepolia RPC. Modules are responsibilities, not user roles. Public visitors/signing-up users and invited users have account/onboarding use cases. Future Viewer/Security Reviewer/Operations User roles are not current project roles.

Human owners of the five vertical slices are Member1 Pipeline/Execution; Member2 Deployment/Registry; Member3 Monitoring/Events/Alerts; Member4 Security/Governance; Member5 Platform/Access (§1 p1). No capacity or deadlines are assumed.
