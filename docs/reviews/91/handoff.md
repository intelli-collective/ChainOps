# Review Handoff - #91 feat(web): add design tokens and base UI kit from Figma

## 1. Phase
- Ticket: #91 / T-P-020 - design tokens and base UI kit from Figma
- Module: platform / shared frontend infrastructure; developer owns M4
- Developer: Kaveesha Nethmal (`kaveesha-neth`)
- Development tool: Codex; model: UNAVAILABLE - model identifier not recorded
- Date: 2026-12-05

## 2. Objective
Deliver a traceable design-token foundation, reusable native Button and development-only showcase. The developer approved dark-only implementation; original light-theme acceptance remains unsatisfied pending lead approval.

## 3. Implemented
- Deterministic generation and drift checks for 93 Figma variable records, preserved aliases/IDs, typography and component-derived geometry; incompatible alias types rejected with regression tests.
- Native React/HTML, CSS Modules and primitive/semantic custom properties; consumption and future theme-boundary conventions documented without light mode or a switch.
- Native Button variants and accessible interaction styling, individual Lucide chevron, bundled Inter; `/dev/ui` is unlinked/noindex and returns production 404.
- Finalized Atlas, approved supplemental mappings and excluded legacy definitions kept distinct; decisions recorded in Deferred-Decisions/M1.md.
- Exact dependencies: `lucide-react@1.87.0` (ISC), `@fontsource-variable/inter@5.3.0` (OFL-1.1). Approved Lucide substitution preserves release-age policy with no exclusions/overrides; frozen install passed.
- Optional Next OpenTelemetry peer normalization reproduced through pnpm 12.25.1 from baseline manifests; no manual lockfile edits or instrumentation added.

## 4. Changed files
```text
M	apps/web/package.json
A	apps/web/src/app/dev/ui/page.tsx
A	apps/web/src/app/dev/ui/ui-showcase.module.css
A	apps/web/src/app/dev/ui/ui-showcase.tsx
M	apps/web/src/app/layout.tsx
A	apps/web/src/lib/ui/button.module.css
A	apps/web/src/lib/ui/button.tsx
A	apps/web/src/styles/README.md
A	apps/web/src/styles/figma-tokens.json
A	apps/web/src/styles/generate-tokens.mjs
A	apps/web/src/styles/globals.css
A	apps/web/src/styles/tokens.css
A	apps/web/src/styles/tokens.spec.mjs
M	docs/predev/07-Development-Plan/Deferred-Decisions/M1.md
M	pnpm-lock.yaml
```

## 5. Approved references
- `AGENTS.md` - engineering constraints; `docs/predev/06-AI-Dev-Kit/Agent-Workflow.md` - implementation/review workflow; `Definition-of-Done.md` in the same directory - completion checks.
- `docs/predev/01-Decisions/ADR/ADR-003-frontend-nextjs.md` - frontend architecture; ADR-030-git-workflow-main-only.md and ADR-031-ai-tooling-plan-mode-first.md in the same directory - Git and independent review.
- Requirements: issue #91 / T-P-020 in `docs/predev/07-Development-Plan/tickets.json`; descriptive acceptance criteria have no formal AC IDs. No IDs invented.
- Figma: [Finalized 11-25, page 6290:39578](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6290-39578), dashboard `6290:40216`; committed evidence in `apps/web/src/styles/figma-tokens.json`, with variable collections/modes, raw aliases, source IDs and classifications.
- `apps/web/src/styles/README.md` - provenance boundaries, supplemental mappings, regeneration, usage and future themes; `docs/predev/07-Development-Plan/Deferred-Decisions/M1.md` - LATER-M1-025/026 decisions.
- Not approved / open: lead approval of dark-only deviation and shared frontend decisions; Figma font binary revision unknown; final visual/accessibility verification incomplete.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Figma token fidelity and screenshot comparison | Partially met | Source snapshot, generated CSS and 11 foundation tests; rendered comparison/PR attachments outstanding |
| Original light-theme functionality | Not met | No approved Light mode; developer-approved dark-only deviation still requires lead approval |
| Applicable status WCAG AA | Partially met | Source pairing contrast tests pass; comprehensive rendered pairings and non-text/focus checks outstanding |
| Frontend production build | Met | Existing local build and linked CI build |

## 7. Verification
Existing Stage 8 local results are reused; no comprehensive validation session was repeated. Durable CI evidence for completed implementation revision `02c7763cc745000e9f03eb845db9d7d3b4fe6d40`: [all nine checks passed](https://github.com/intelli-collective/ChainOps/actions/runs/47541672901).

| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm install --frozen-lockfile` | Dependencies | PASS | Recorded Stage 8; linked CI install also passed |
| `pnpm lint` | Workspace / token drift | PASS | Recorded Stage 8 and linked CI |
| `pnpm typecheck` | Workspace | PASS | Recorded Stage 8 and linked CI |
| `pnpm test` | Workspace | PASS | 900 local tests including 11 foundation tests; linked CI also passed |
| `pnpm --filter @chainops/web build` | Frontend | PASS | Recorded Stage 8; linked CI build passed |
| `pnpm build` | Workspace | PASS | Recorded Stage 8 and linked CI |
| `node --test ".github/scripts/test/*.test.mjs"` | CI scripts | PASS | 34 recorded Stage 8 tests |
| `pnpm test:int` | API / PostgreSQL | FAIL | Last run Stage 6: 169 passed, same two baseline migration failures; not rerun against final implementation |
| Dedicated final visual/accessibility/integration validation | Reviewer work | NOT RUN | Explicitly delegated by developer to independent Claude reviewer |

- Coverage: UNAVAILABLE - runner did not print coverage metrics.
- Browser smoke already recorded: development showcase 200, production showcase 404, homepage 200, native disabled/focus behavior, 360px layout without overflow and no page errors; not a complete accessibility or fidelity assessment.
- Source tests cover action/status/text contrast and focus pairing; these do not establish comprehensive rendered WCAG conformance.
- Baseline integration failures: clean main `fc0f1b084f07ddb6232f881e059f3909d11aa260` had 126 passed / 2 failed; Stage 6 had 169 passed / the same 2 failed. `apps/api/src/platform/db/database.int.spec.ts:107` expected journal length 3, got 6; line 192 raised EISDIR while reading a missing generated filename. Underlying generation failure remains undiagnosed. PR #338 preserves baseline links and error excerpts; no backend/database code changed.
- Local Docker image build previously encountered proxy/Corepack network failure; later linked CI image build passed. No new local image-build success claimed.

## 8. Known limitations and unfinished items
- User explicitly skipped dedicated Stage 9; remaining verification is reviewer work, not completed acceptance. No `validation.md` or independent `review.md` is claimed.
- Reviewer must produce actual Figma/rendered screenshot comparison and publish evidence, complete accessibility checks and verify current integration results against the documented baseline.
- Workspace-only artifacts: `/workspace/chainops-stage2/dashboard-reference.png`, `/workspace/chainops-stage8/showcase-smoke.png` and Stage 6/8 result logs. These are not portable PR attachments; reviewer must recapture where unavailable.
- Open questions for owners: Trishan0 must approve or reject dark-only deviation; original light criterion remains unchecked. Exact Figma font revision and rendered font fidelity remain unverified.

## 9. Git
- Base branch: main
- Base commit SHA: 2241038eeca71d117783060dcb5d62c20fc95c9e
- Implementation branch: 91-design-tokens-ui-kit
- Reviewed implementation commit SHA (last application code): 075b753d4f030cc4f5628bb15c20a88e556f0b0b
- Additional implementation documentation revision: 02c7763cc745000e9f03eb845db9d7d3b4fe6d40; include this already-published conventions/decision commit in review. It predates the separate handoff commit; no later application changes are intended.
- Pushed to origin: yes, both reviewed revisions already published
- Working tree at handoff: clean at completed implementation revision; this handoff is a separate documentation-only commit
- PR: https://github.com/intelli-collective/ChainOps/pull/338 (draft)

## 10. Instructions for Claude's review
- Review range: `2241038eeca71d117783060dcb5d62c20fc95c9e...02c7763cc745000e9f03eb845db9d7d3b4fe6d40`; distinguish last-code revision above from subsequent conventions documentation. Verify subsequent commits contain only review documents.
- Independent Claude Code review is explicitly requested using `chainops-code-review`; produce `docs/reviews/91/review.md` with actual findings and result. This handoff is not that review.
- Focus first on generator alias typing/determinism/provenance, supplemental mapping boundaries, Button semantics/focus/disabled states and development-only route guard.
- Security surfaces touched (A-K): none of the business security invariants; inspect development-page production exclusion.
- Documentation consistency check needed: yes - consumption conventions, provenance, dependencies, future theme boundaries and unapproved light-theme deviation.
- Commands to re-run as warranted: `pnpm --filter @chainops/web tokens:check`, `pnpm --filter @chainops/web test`, `pnpm --filter @chainops/web build`, `pnpm test:int`; classify integration failures against the recorded baseline without unrelated database fixes.
- Visual responsibility: render `/dev/ui` in development; compare against the authoritative Figma page/component sources read-only, verify font loading/metrics, surfaces, geometry and interaction states; attach real reference/rendered screenshots to the PR. Recheck production 404.
- Accessibility responsibility: calculate actual foreground/background pairings including alpha composition, normal/large text and applicable non-text/focus states; verify keyboard activation, visible focus, disabled semantics and non-colour status meaning. Request owner approval for changes to approved Figma values.
- Out of scope, don't review as implementation changes: historical prototypes, later application shell/forms/tables/dialog tickets, unrelated backend/database repairs. Existing migration failures remain relevant validation limitations.
- Keep PR draft until required review/findings and Definition of Done are resolved; independent review never replaces human lead approval.
