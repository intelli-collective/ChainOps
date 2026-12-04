# Package integrity report

| Check | Result | Measured detail |
| --- | --- | --- |
| original file inventory | PASS | 356 original files retained; 40 added from the November 19 UI export; 0 removed; 396 packaged files |
| handover documentation changes | PASS | 24 original content files updated; 330 original files are byte-identical, excluding this report and the manifest. The final pass changed 11 content files relative to the high-and-medium ZIP. |
| November 19 UI export | PASS | All 67 files under `03-UI-UX/` match the supplied UI export byte for byte; Nov-19 page count is 116 frames, while the retained bulk snapshots cover 99 Nov-18 frames |
| source evidence preservation | PASS | All 59 source-evidence checksum entries validate |
| all JSON parse | PASS | 34 files; 0 errors |
| all CSV parse and row widths | PASS | 39 files; 0 errors |
| CSV headers | PASS | Original columns retained; only the finding register adds one `design_status` column |
| finding register | PASS | 144 unique findings; 31 added; Nov-19 M1 design status: 38 fixed and 3 partly fixed |
| local Markdown file links | PASS | 224 Markdown files checked; 0 broken relative file links |
| decision crosswalk | PASS | 63 unique canonical decision IDs and 84 unique alias keys; original IDs and alias mappings retained |
| package manifest | PASS | 395 file sizes and SHA-256 hashes; manifest excludes its own hash |
| Figma design file | UNCHANGED | F1–F8 recorded as pending; F9 requires no design edit |

## Decisions reconciled

- High-priority pass (handover H1–H8): project creation and creator PM assignment are resolved; re-run uses the latest saved config and records its version, but queued-run config binding is open; the project repository is immutable; Replace key behavior while a deployment is pending awaits confirmation.
- Medium-priority pass (handover M1–M10): documented wallet rules while keeping history open; updated the data catalog, proposed build-variable permissions and re-run acceptance criteria; reconciled first-run landing and November 19 M5 design evidence; added 31 findings. No replacement system specification PDF was supplied; decisions A–C take precedence over the preserved November 18 evidence.
- Low-priority pass (handover L1–L6): marked three gaps fixed in design, documented webhook result labels and Add / Edit build variable, clarified approval displays, updated the overview counts and regenerated the manifest. Figma follow-ups are recorded without editing the design or re-exporting snapshots.

## Prior confirmed baseline

- PM approval attaches to the Pipeline Run and validated artifacts, not a deployment request or network. Every deployment target requires the same run-level approval; no separate Local/Sepolia or per-deployment approval is required.
- The run initiator cannot approve their own run; a different authorized PM must approve.
- Deployment is restricted to PM/Developer members with active access to the selected project; backend authorization is rechecked before signing.
- An ambiguous post-broadcast result is `Unknown / Reconciliation Needed`; another deployment attempt is blocked until chain reconciliation establishes a safe outcome.
- Contract Registry registration is idempotent. A Registry write failure triggers Registry-sync retry only, never redeployment.
- Deployment status, Registry-sync status and watcher status are independent. M2 completes after Registry registration; mandatory M3 watcher initialization is asynchronous and M3 owns recovery.
- Deployment list statuses are Pending/Confirmed/Failed; Registry statuses are Sync Pending/Registered/Sync Failed; watcher statuses are Starting/Active/Failed.

## Validation boundaries

All original source-extraction artifacts and the original source PDF remain historical evidence; current project decisions supersede earlier environment-specific approval and optional-watcher interpretations in derived documents. The source extraction ledger was intentionally not rewritten.

The package checks validate file preservation, CSV/JSON structure, relative Markdown file links and source checksums. They do not prove application implementation, API execution, database migrations, blockchain behavior, security/performance testing, or visual rendering of diagrams. Engineering details still open in the documents (for example nonce/replacement recovery, timeout thresholds, exact M2→M3 payload, version-family/reset behavior, and manual non-main approval routing) remain open rather than being invented.

`PACKAGE-MANIFEST.json` records every packaged file except itself and is regenerated for this release. `12-Source-Evidence/Checksums.csv` remains the source-evidence checksum authority; `Original-Checksums.csv` remains an untouched historical record.
