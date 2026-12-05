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
  State/status meaning needs visible text, not colour alone. This foundation does not
  provide future dialog, table, form or product status components.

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
dark values exist now. `/dev/ui` is planned as development-only, unlinked and noindex;
production access requires separate explicit project approval.
