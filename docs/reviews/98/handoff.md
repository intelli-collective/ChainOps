# Review handoff — #98 (P-57, feat(m5): public pages)

- **Branch:** `98-build-public-pages`
- **Base SHA:** `8255946c43487da6d0dd781358938e9838fb9e99`
- **Reviewed SHA:** `0a76931`
- **PR URL:** none (not pushed / no PR opened)

## Approved references read
- `AGENTS.md` (repo root)
- `apps/web/src/features/m5-platform/AGENTS.md`
- `docs/predev/07-Development-Plan/redesign-2026-12/ChainOps-Post-Demo-Tickets.md` (`P-57`)
- Figma frames (`6290:39579`, `6290:44191`, `6290:44224`, `6290:44258`)

## Commits
- `d651bf8` `feat(m5): add public shell and home page`
- `19bb3a5` `feat(m5): add public workflow page`
- `e892f17` `feat(m5): add public security page`
- `b7fbed7` `feat(m5): add public docs page and tests`
- `172c9dd` `fix(m5): remove unused param in public test stub`
- `0a76931` `fix(m5): forward aria attributes in public test stub`

## Changed files
- `apps/web/package.json`
- `apps/web/public/public-pages/home-hero.webp`
- `apps/web/public/public-pages/workflow-art.webp`
- `apps/web/public/public-pages/security-art.webp`
- `apps/web/public/public-pages/docs-art.webp`
- `apps/web/src/app/(public)/page.tsx`
- `apps/web/src/app/(public)/workflow/page.tsx`
- `apps/web/src/app/(public)/security/page.tsx`
- `apps/web/src/app/(public)/docs/page.tsx`
- `apps/web/src/features/m5-platform/public/public-pages.module.css`
- `apps/web/src/features/m5-platform/public/public-shell.tsx`
- `apps/web/src/features/m5-platform/public/public-feature-page.tsx`
- `apps/web/src/features/m5-platform/public/home-page.tsx`
- `apps/web/src/features/m5-platform/public/workflow-page.tsx`
- `apps/web/src/features/m5-platform/public/security-page.tsx`
- `apps/web/src/features/m5-platform/public/docs-page.tsx`
- `apps/web/src/features/m5-platform/public/index.ts`
- `apps/web/src/features/m5-platform/public/public-pages.spec.mjs`
- `apps/web/src/features/m5-platform/public/test-stubs.mjs`

## Verification & real results
- `pnpm --filter @chainops/web lint`: **PASS** (0 errors, 0 warnings)
- `pnpm typecheck`: **PASS** (7/7 packages)
- `pnpm test`: **PASS** (7/7 tasks; `@chainops/api` 78 files / 638 tests; `@chainops/web` passed including 2 tests in `public-pages.spec.mjs`)
- **Not run:** Lighthouse accessibility audit / live browser rendering (stack not started here; semantic landmarks, skip link, `aria-current="page"`, and `:focus-visible` outlines are implemented and verified in `public-pages.spec.mjs`).

## Acceptance criteria (P-57 / #98)
- Open all four pages signed out (`/`, `/workflow`, `/security`, `/docs`) — **Met** (static render verified in `public-pages.spec.mjs`; live browser check pending).
- Sign in and sign up links work — **Met** (`Sign in` -> `/sign-in`, `Get Started` -> `/sign-up` verified in `public-pages.spec.mjs`).
- Use the pages with keyboard only — **Met (landmarks, skip link, native `<a>` links, `:focus-visible` outlines; live browser tab-order check pending)**.
- Match Figma public frames; Lighthouse accessibility >= target — **Partially met / Not verified for Lighthouse** (copy and layout match Figma frames; Lighthouse not run locally).

## ASSUMPTION
- **ASSUMPTION (Sign in link in header):** The Figma frames (`6290:39579`, `6290:44191`, `6290:44224`, `6290:44258`) show only `Get Started` (`/sign-up`), whereas ticket P-57 requires both Sign in and Sign up links. Added `Sign in` (`/sign-in`) next to `Get Started` (`/sign-up`) in `PublicShell` on all four pages.
- **ASSUMPTION (Lighthouse target):** Ticket P-57 states "Lighthouse accessibility >= target" without a numeric score; targeting >= 90.
