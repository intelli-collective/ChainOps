# ChainOps web foundation

The visual authority is [Finalized 11-25](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6290-39578).
`figma-tokens.json` is a scoped extraction, not a complete Figma export. Each variable
retains its original name, ID, collection, Dark mode ID, raw value/alias and classification.
Typography retains style IDs; component geometry retains node IDs and source properties.

**Dark only:** the developer approved dark mode because no approved Light mode is
available. This does not satisfy the original issue's light-theme criterion as written;
record that scope clarification in the PR and decision documentation. Wireframe and
historical light redesigns are not alternative authorities.

## Consume the foundation

- Import `tokens.css` and `globals.css` once from the root layout.
- In CSS Modules, use semantic roles such as `var(--co-bg-card)`,
  `var(--co-text-primary)` and `var(--co-action-primary-bg)`. Do not repeat their literals.
- `--co-palette-*` properties hold Atlas primitives; ordinary components consume
  semantic aliases. These public CSS names are implementation mappings, not renamed
  source variables. Original Figma names/code syntax remain discoverable by source ID.
- `--co-space-sm/md/lg` are 8/16/24px; `--co-radius-md` is 8px. The compact button
  height/padding, pill radius and focus width are component-derived, not Figma variables.
- Typography roles expose size, weight, line-height and tracking. The bundled font face
  is called `Inter Variable`; `--co-font-family` maps Figma Inter to that face with a
  system sans-serif loading fallback. Use evidenced weights 400/600/700. The Figma font
  binary revision is unknown: verify loaded fonts and visual metrics before claiming fidelity.
- Keep native button/link semantics, accessible names and visible keyboard focus.
  Shared display components use visible status text and preserve native table and button semantics.

## Provenance boundaries

Finalized Atlas roles define the refined surface and cyan control vocabulary. Legacy
Atlas entries and old jade actions are excluded from this snapshot, not silently merged.
The following missing Atlas roles use explicitly approved existing-source supplements:

| Public role | Supplemental source variable | Reason |
|---|---|---|
| `--co-status-info-bg` | `VariableID:149:83` | Atlas supplies info foreground only |
| `--co-status-neutral-fg/bg` | `VariableID:149:84/85` | Atlas has no neutral status pair |
| `--co-disabled-bg/fg` | `VariableID:149:55/63` | Atlas has no disabled control pair |

Their primitive dependencies retain the `--co-supplemental-source-*` namespace.
Focus colour comes from Atlas. Its 2px width is approved reuse of node `6437:20562`'s
stroke, not a discovered focus-width variable. Utility button states share their source
background alias; do not invent a hover colour. The three inspected effect styles are
empty, so `--co-shadow` is `none`; this is not an invented elevation scale.

## Shared display components

- Use the private `#ui/data-table`, `#ui/pagination`, `#ui/status-badge`, `#ui/screen-states`, and
  `#ui/key-value-panel` entries. Screens supply safe copy, stable row IDs, accessible sort controls,
  and available cursor actions. Long values may wrap or use the named table scroll region.
- The table header consumes `--co-table-header-bg`, sourced from Finalized node `6290:40733`.
  Badge variants reuse the existing semantic status pairs. Variant dimensions and outline opacity
  are local to the display stylesheet and retain their source references in the validation report.
- Standard web tests render the actual React components and check authoritative enum and formatter
  behavior. Chromium interaction and computed-style evidence is documented in
  [the #104 validation report](../../../../docs/reviews/104/validation.md).

## Regeneration and validation

```sh
pnpm --filter @chainops/web tokens:generate
pnpm --filter @chainops/web tokens:check
pnpm --filter @chainops/web test
```

Never edit generated `tokens.css` directly. The generator sorts declarations and retains
semantic alias chains. Float32 channels within 0.001 of an 8-bit channel are serialized
as the corresponding hex byte; other values retain six decimal places in RGB. Full raw
channels remain in the snapshot. Drift checks are read-only and run through existing
`pnpm lint` and `pnpm test` commands. Tests reject missing/cyclic aliases and validate
source colour pairs; they do not replace computed-style or visual verification.

When Figma changes, capture the affected approved sources read-only, review provenance
and mappings, regenerate, and run all checks. Do not add arbitrary scales or resolve a
source conflict silently. Keep semantic names stable for future approved themes; only
dark values exist now. `/dev/ui` is development-only, unlinked and noindex;
production access requires separate explicit project approval.

## Components and theme extension

Use `Button` from `src/lib/ui/button.tsx` with a visible label, native props and a
`primary`, `secondary` or `caution` variant. It defaults to `type="button"`; use
`type="submit"` explicitly in a future form. Disabled uses native `disabled`, not
`aria-disabled` alone. Decorative icons are hidden; icon-only controls require an
accessible name. Import matching Lucide icons individually, not a dynamic icon registry.
Button hover underlining and focus/active outlines are authored feedback: source button
variants share their bound background, so no new hover colour is invented. Compact
12px type reuses the source-backed description size with the label's 600 weight/1.4
line height, matching the sampled utility label. A 30px minimum height can expand for
content; no fixed clipping or custom keyboard event handling is used.

The showcase is available only when Next runs in development. Production `/dev/ui`
returns 404; robots metadata and lack of navigation links supplement that guard. Its
1440px maximum layout and 240px sample columns organize this developer reference only;
they are presentation choices, not new Figma design tokens.

Today `:root` defines dark defaults and the document is marked `data-theme="dark"`.
For a future approved theme, generate overrides on the **same root element** using
its theme attribute, retaining stable semantic names and alias relationships. Include
approved supplemental values and `color-scheme` in that review. Do not override just
primitive values on a descendant and expect inherited, already-computed semantic
properties to re-resolve: a scoped theme would need both layers declared at its own
boundary. No light values, switch, automatic OS selection or persistence exist now.

## Dependency resolution note

Adding the pinned font with pnpm 12.25.1 also bound Next 16.5.0's optional
`@opentelemetry/api` peer to the existing workspace version 1.10.0. The baseline
lockfile already contained that version for backend dependencies and enabled
`autoInstallPeers`; the font package itself declares no runtime dependencies.
This was reproduced from baseline `2241038eeca71d117783060dcb5d62c20fc95c9e` manifests
in an isolated directory: adding only `@fontsource-variable/inter@5.3.0` with
`--lockfile-only` reproduced the first commit's lockfile byte-for-byte. No manual
lockfile edits, Next version change, telemetry initialization or instrumentation code
were introduced. Frozen installation remains the reproducibility check.

Internal TSX imports use the private package imports `#ui/button` and
`#dev/ui-showcase`. TypeScript Bundler resolution supports package imports; this avoids
Turbopack's failure to substitute `.tsx` for relative `.js` imports while retaining
the project's relative ESM convention. No public package exports or shared contracts
are added. Other source imports keep their actual CSS/JSON extensions.

Lucide is pinned to `1.87.0`, replacing the initially approved `1.88.0` with explicit
developer approval. Version 1.88.0 was inside the 24-hour release-age window. Version
1.87.0 was published on 3 December 2026, declares React 19 peer support and ISC licensing,
and includes the required individual chevron export. No dependency-policy exclusion or
override is retained. Lockfiles are updated with pnpm and verified by frozen installation.
The original issue's light-mode criterion remains unsatisfied until the team lead formally
approves the dark-only deviation; developer authorization is not represented as lead approval.

## Application shell (#103)

Owner-approved scope and size exception: issue #103 comment 7453005242 (2026-12-06,
Kaveesha conveying Trishan0/Fazreen11 approval); navigation count: comment 7452903741.
The fourteen groups use finalized labels; Registry report stays nested. Source frames:
6290:40216 (dashboard), 6290:40704 (builds), 6290:43540 (settings). Sidebar is 256px,
content padding 40px, rows 30px/6px radius; these are observed component dimensions,
not a new scale. The shared controls do not recreate the hidden 80px toolbar.
Brand image is a genuine read-only export of 6362:20408.

`--co-shell-selection-bg` is the resolved finalized fill at
`I6290:40229;6183:875`: VariableID:2:52 → 2:51 → 149:18, Dark mode 2:3,
#007a6c. `--co-shell-selection-overlay` retains its second fill, black at 20%.
CSS layers the overlay over the base (approximately #006256 when composited).
These narrowly scoped component-derived roles do not change Atlas action roles or
import any other legacy palette. Actual computed colour/contrast is in validation.md.

Implementation decisions approved with the plan: below 768px, native modal navigation
drawer; 16px narrow content padding. Native dialogs provide containment/Escape and
return focus to their trigger. No spring motion, hover-only menus or forced route focus.
Page headings/breadcrumbs/actions belong to screens. The reusable placeholder is server-rendered.

Production serializes no stand-in organizations and cannot enable the development
navigation preview. Fixtures are display-only, explicitly labelled, and never claim
sessions, memberships or permissions. Until T-M5-013 integration, production shows
URL context, unavailable switching, and no unfinished navigation. Development preview
uses the same components with only availability changed. Unknown context is never
silently replaced. Fixture names/IDs trace to #101 and finalized overlays 6290:44561–62;
extra `demo-*` IDs are visibly non-production examples, not contract fixtures.
The shell content surface also retains the literal #100f0d fill from 6437:20532
through `--co-shell-content-bg`; the pre-existing Atlas `--co-bg-shell` (#111111)
is unchanged. This is a component-derived fill, not an invented palette colour.

Stage 5 source reinspection (6290:40216 / 6290:40704 / 6290:43540):
main selected links retain green with no underline or new edge indicator, including
hover. Expanded parents use cyan #01d4e5 and upward chevron. Selected submenu source
`I6290:40717;6187:14065;6290:46748` is 170×30px with 6px radius, neutral fill
(raw channel 0.098477587, rendered nearest byte #191919), 1px cyan inside left stroke,
13px/600 Inter and 16px text inset. Its row begins 26px inside the 206px group.
Separate selectors prevent main selection from leaking into nested links. Build › Runs
reuses `/build`; Configuration has no approved route and remains absent. Native details
handles keyboard expansion; explicit button/expanded semantics supplement Chromium's
CSS-layout-dependent summary accessibility mapping. Focus remains independent.
These are established Figma treatments, not accessibility modifications. Reassessment
and any remaining contrast limitation are recorded in validation.md; no claim of full
WCAG compliance or approval to alter the main selection is implied.

## Forms, dialogs and feedback (#105)

The #105 components and showcase use native React forms with the existing shared Zod schemas.
[LATER-M1-028](../../../../docs/predev/07-Development-Plan/Deferred-Decisions/M1.md#later-m1-028--form-library-platform--open)
records the proposed platform default and reconsideration criteria. It remains open pending lead authorization.

- Import `TextInput`, `Textarea`, `Select` and `Checkbox` from `#ui/fields`.
  Pass the visible label, native props and any description or errors. Use
  `defaultValue`/`defaultChecked` for uncontrolled fields or React state and change
  handlers for controlled fields. Refs target the native element. Use `FieldError`
  for visible form-level feedback.
- Convert `FormData` explicitly at the screen boundary. Use `has` for an absent
  checkbox, `getAll` for repeated names, and check that scalar values are strings
  before applying schema-specific null or empty-value rules. Disabled controls
  are omitted by HTML. Text-like read-only controls still submit. Parse using the
  shared schema and let the API remain authoritative.
- Pass the decoded API-11 payload to `mapProblemFields` with exact registered
  paths. Display its message arrays with the affected fields and retain the
  summary for form-level, stale layout and malformed entries. Clear an edited
  field's stale server feedback and use a submission generation or a cancellation
  mechanism to prevent older responses from overwriting new state. Keep local
  schema errors separately. Callers own API transport and non-validation errors.
- Import `Dialog` from `#ui/dialog` and own its `open` state. Provide a title,
  optional description, and body/footer content. Use an initial-focus ref when
  the close control is unsuitable. Escape and close actions request a controlled
  close. For blocking async confirmation, `#ui/typed-confirm` handles a phrase,
  retry, and duplicate submission within that interaction.
- Place `ToastProvider` around a feature or layout that needs transient feedback,
  then call `useToast().notify` with a severity, message and optional title.
  The provider displays three at once and promotes waiting notifications in order.
  Success and info spend six seconds visible outside hover and focus. Warning
  and error stay until dismissed. Use durable in-form feedback for errors that
  block progress, including while a native modal is open.

The finalized field sizes, 560px dialog maximum and 339px toast maximum are
desktop references. Controls shrink with their parent and text feedback can wrap
within narrow grids. Native single-line inputs retain their own horizontal editing
behavior. Dialogs scroll within short viewports and actions wrap. The toast stack
respects safe-area edges and scrolls vertically in short viewports. Checkbox,
read-only, focus, pending and additional severity variants use the existing design
roles. The scoped form stroke comes from `I6290:44564;5078:636` (`#58726b`).
Toast contrast uses the Atlas severity pairs. Lucide equivalents were authorized
for the unavailable Figma exports. See the #105 validation for measured results.
