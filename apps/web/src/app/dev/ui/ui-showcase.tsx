import type { CSSProperties } from "react";
import ChevronDown from "lucide-react/icons/chevron-down";
import { Button } from "#ui/button";
import source from "../../../styles/figma-tokens.json";
import { DisplayShowcase } from "./display-showcase";
import { InteractionShowcase } from "./interaction-showcase";
import styles from "./ui-showcase.module.css";

type Variables = CSSProperties & { [key: `--${string}`]: string };
const palette = source.tokens.filter((token) => token.classification === "finalized-primitive");
const semantic = source.tokens.filter((token) => token.classification === "finalized-atlas");

export function UiShowcase() {
  return (
    <main className={styles.showcase}>
      <header>
        <p className={styles.eyebrow}>CHAINOPS · DEVELOPER REFERENCE</p>
        <h1>UI foundation</h1>
        <p>Finalized Atlas · Dark only</p>
        <p className={styles.muted}>
          Light mode is unavailable. Supplemental mappings retain separate provenance. This
          development-only page is not in application navigation.
        </p>
      </header>
      <section aria-labelledby="surfaces">
        <h2 id="surfaces">Surfaces and semantic roles</h2>
        <div className={styles.grid}>
          {["canvas", "shell", "section", "card", "nested", "control", "elevated", "input"].map(
            (name) => (
              <article
                key={name}
                className={styles.surface}
                style={{ "--sample-bg": `var(--co-bg-${name})` } as Variables}
              >
                <h3>{name}</h3>
                <p>Primary text</p>
                <p className={styles.secondary}>Secondary text</p>
                <p className={styles.muted}>Muted text</p>
                <code>--co-bg-{name}</code>
              </article>
            ),
          )}
        </div>
      </section>
      <section aria-labelledby="actions">
        <h2 id="actions">Native button states</h2>
        <p>
          Tab to focus; hover or press to inspect. These samples have no business action. Hover
          keeps the source colour; underlining and focus/active outlines are authored interaction
          cues.
        </p>
        <div className={styles.row}>
          <Button>Continue</Button>
          <Button variant="secondary">
            Select project <ChevronDown size={16} aria-hidden="true" />
          </Button>
          <Button variant="caution">Review warning</Button>
          <Button disabled>Unavailable</Button>
        </div>
      </section>
      <DisplayShowcase />
      <InteractionShowcase />
      <section aria-labelledby="status">
        <h2 id="status">Status pairings</h2>
        <p className={styles.muted}>Semantic colour pairs used by the shared display components.</p>
        <div className={styles.grid}>
          {["success", "warning", "error", "info", "neutral"].map((name) => (
            <article
              key={name}
              className={styles.status}
              style={
                {
                  "--sample-bg": `var(--co-status-${name}-bg)`,
                  "--sample-fg": `var(--co-status-${name}-fg)`,
                } as Variables
              }
            >
              <strong>{name}</strong>
              <p>
                {name === "info" || name === "neutral"
                  ? "Includes approved supplemental source"
                  : "Finalized Atlas pair"}
              </p>
            </article>
          ))}
        </div>
      </section>
      <section aria-labelledby="typography">
        <h2 id="typography">Typography · Inter</h2>
        {source.typography.map((style) => (
          <div
            key={style.id}
            className={styles.typeSample}
            style={{
              fontSize: `var(--co-type-${style.role}-size)`,
              fontWeight: `var(--co-type-${style.role}-weight)`,
              lineHeight: `var(--co-type-${style.role}-line-height)`,
              letterSpacing: `var(--co-type-${style.role}-tracking)`,
            }}
          >
            <p>{style.role} · Build with confidence</p>
            <code className={styles.caption}>
              {style.fontSize}px · {style.fontName.variationSettings.wght} · {style.id}
            </code>
          </div>
        ))}
      </section>
      <section aria-labelledby="geometry">
        <h2 id="geometry">Spacing, radii, borders and effects</h2>
        <div className={styles.row}>
          {["sm", "md", "lg"].map((name) => (
            <div key={name}>
              <div className={styles.space} style={{ width: `var(--co-space-${name})` }} />
              <code>space-{name}</code>
            </div>
          ))}
          <div className={styles.radius}>radius-md · 8px</div>
          <div className={styles.pill}>Component-derived pill · 999px</div>
        </div>
        <p>
          Compact button: 30px minimum height, 12px inline padding. Focus: approved 2px stroke
          reuse. Shadow: none (inspected source effect styles are empty).
        </p>
        <div className={styles.borderSample}>Finalized control border · no shadow</div>
      </section>
      <section aria-labelledby="palette">
        <h2 id="palette">Primitive palette</h2>
        <div className={styles.grid}>
          {palette.map((token) => (
            <article key={token.id} className={styles.token}>
              <span className={styles.swatch} style={{ background: `var(${token.css})` }} />
              <code>{token.css}</code>
              <small>{token.id}</small>
            </article>
          ))}
        </div>
      </section>
      <section aria-labelledby="catalogue">
        <h2 id="catalogue">Semantic source catalogue</h2>
        <div className={styles.grid}>
          {semantic.map((token) => (
            <article key={token.id} className={styles.token}>
              <code>{token.css}</code>
              <small>{token.name}</small>
              <small>{token.id}</small>
            </article>
          ))}
        </div>
      </section>
      <footer className={styles.muted}>
        Source: {source.pageName} · {source.pageId}. Full aliases, raw values and supplemental
        classifications are in src/styles/figma-tokens.json.
      </footer>
    </main>
  );
}
