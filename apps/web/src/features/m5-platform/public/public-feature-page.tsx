import Image from "next/image";
import { SquareDot } from "lucide-react";
import styles from "./public-pages.module.css";
import { type PublicPageKey, PublicShell } from "./public-shell";

export interface PublicPillar {
  readonly title: string;
  readonly description: string;
}

export interface PublicFeaturePageProps {
  readonly active: Exclude<PublicPageKey, "product">;
  readonly eyebrow: string;
  readonly heading: string;
  readonly lead: string;
  readonly pillars: ReadonlyArray<PublicPillar>;
  readonly artworkSrc: string;
  readonly artworkAlt: string;
  readonly bottomTrail: string;
}

export function PublicFeaturePage({
  active,
  eyebrow,
  heading,
  lead,
  pillars,
  artworkSrc,
  artworkAlt,
  bottomTrail,
}: PublicFeaturePageProps) {
  return (
    <PublicShell active={active}>
      <div className={styles.heroGrid}>
        <div className={styles.copyCol}>
          <p className={styles.eyebrow}>{eyebrow}</p>
          <h1 className={styles.heading}>{heading}</h1>
          <p className={styles.lead}>{lead}</p>
          <ul className={styles.pillarsList}>
            {pillars.map((pillar) => (
              <li key={pillar.title} className={styles.pillarItem}>
                <SquareDot size={20} className={styles.pillarIcon} aria-hidden="true" />
                <div>
                  <h2 className={styles.pillarTitle}>{pillar.title}</h2>
                  <p className={styles.pillarDesc}>{pillar.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.artCol}>
          <Image
            src={artworkSrc}
            alt={artworkAlt}
            width={1448}
            height={1086}
            sizes="(max-width: 900px) 100vw, 560px"
            className={styles.artwork}
            priority
          />
        </div>
      </div>

      <p className={styles.bottomTrail}>{bottomTrail}</p>
    </PublicShell>
  );
}
