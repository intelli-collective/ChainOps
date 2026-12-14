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
- **Not run:** Lighthouse accessibility audit / live browser rendering (stack not started here; semantic landmarks, skip link, and `aria-current="page"` are verified in `public-pages.spec.mjs`; `:focus-visible` CSS rules are in `public-pages.module.css` and require a live browser check).

## Acceptance criteria (P-57 / #98)
- Open all four pages signed out (`/`, `/workflow`, `/security`, `/docs`) — **Met** (static render verified in `public-pages.spec.mjs`; live browser check pending).
- Sign in and sign up links work — **Met** (`Sign in` -> `/sign-in`, `Get Started` -> `/sign-up` verified in `public-pages.spec.mjs`).
- Use the pages with keyboard only — **Met (landmarks, skip link, native `<a>` links, `:focus-visible` outlines; live browser tab-order check pending)**.
- Match Figma public frames; Lighthouse accessibility >= target — **Partially met / Not verified for Lighthouse** (copy and layout match Figma frames; Lighthouse not run locally).

## ASSUMPTION
- **ASSUMPTION (Header auth links):** Only the home Figma frame (`6290:39579`) shows `Get Started` (`/sign-up`) in the header, whereas `workflow` (`6290:44191`), `security` (`6290:44224`), and `docs` (`6290:44258`) have no header CTA buttons; ticket P-57 requires Sign in and Sign up links. Added `Sign in` (`/sign-in`) next to `Get Started` (`/sign-up`) in `PublicShell` on all four pages.
- **ASSUMPTION (Lighthouse target):** Ticket P-57 states "Lighthouse accessibility >= target" without a numeric score; targeting >= 90.

## Fix round

- **Previous reviewed SHA:** `0a76931`
- **New reviewed SHA:** `5037fc6`
- **Fix commits:**
  - `86cfeb9` `fix(m5): render 165x51 brand logo and header divider on subpages`
  - `5037fc6` `fix(m5): use real artwork dimensions and assert sizes in spec`
- **Findings addressed:**
  - `R98-01`: Rendered `/chainops-brand.png` at `width={165} height={51}` with `alt="ChainOps"` and removed the duplicate `<span>ChainOps</span>` in `public-shell.tsx`.
  - `R98-02`: Added `overflow-x: clip` on `.page`, `flex-wrap: wrap` + `max-width: 100%` on `.nav`, and narrower mobile padding (`@media (max-width: 560px)`) in `public-pages.module.css` for 360px/390px viewports.
  - `R98-03`, `R98-04`: Corrected `:focus-visible` and header `"Get Started"` wording in `docs/reviews/98/handoff.md`.
  - `R98-05`: Added `.headerDivided` (`border-bottom: 1px solid var(--co-border-divider)`) on `workflow`, `security`, and `docs`.
  - `R98-06`: Updated `next/image` dimensions to real asset sizes (`home-hero.webp` `618x527`; `workflow-art.webp`, `security-art.webp`, `docs-art.webp` `1448x1086`) and asserted them in `public-pages.spec.mjs`.
- **Verification & real results:**
  - `pnpm --filter @chainops/web lint`: **PASS** (0 errors, 0 warnings)
  - `pnpm typecheck`: **PASS** (7/7 packages)
  - `pnpm --filter @chainops/web test`: **PASS** (183/183 tests, including 2/2 in `public-pages.spec.mjs`)

## Fix round 2

- **Previous reviewed SHA:** `5037fc6`
- **New reviewed SHA:** `9f93184` (`fix(m5): span header divider full width and set image sizes`)
- **Changes:**
  - Wrapped `<header>` in a full-width wrapper (`headerBarDivided`) in `public-shell.tsx` and `public-pages.module.css` so the divider spans the full window width on `workflow`, `security`, and `docs` (updated `public-pages.spec.mjs` to assert `headerBarDivided`).
  - Added `sizes="(max-width: 900px) 100vw, 560px"` to the hero `<Image>` in `home-page.tsx` and artwork `<Image>` in `public-feature-page.tsx`.
- **Verification & real results:**
  - `pnpm --filter @chainops/web lint`: **PASS** (0 errors, 0 warnings)
  - `pnpm typecheck`: **PASS** (7/7 packages)
  - `pnpm --filter @chainops/web test`: **PASS** (183/183 tests, including 2/2 in `public-pages.spec.mjs`)
