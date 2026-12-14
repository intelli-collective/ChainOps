import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Database, GitFork, ShieldCheck } from "lucide-react";
import styles from "./public-pages.module.css";
import { PublicShell } from "./public-shell";

const FEATURES = [
  { label: "Open Source Friendly", Icon: ShieldCheck },
  { label: "EVM Compatible Networks", Icon: Database },
  { label: "Governed Deployments", Icon: ShieldCheck },
  { label: "End-to-End Traceability", Icon: GitFork },
] as const;

export function HomePageView() {
  return (
    <PublicShell active="product">
      <div className={styles.heroGrid}>
        <div className={styles.copyCol}>
          <p className={styles.eyebrow}>SMART CONTRACT OPERATIONS</p>
          <h1 className={styles.heading}>
            Build. Validate.
            <span className={styles.headingAccent}>Deploy. Monitor.</span>
          </h1>
          <p className={styles.lead}>
            ChainOps is a developer-focused platform that connects your GitHub development with
            automated validation, governed deployment and real-time monitoring for smart contracts.
          </p>
          <Link href="/sign-up" className={styles.ctaButton}>
            Get Started
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>

        <div className={styles.artCol}>
          <Image
            src="/public-pages/home-hero.webp"
            alt="ChainOps smart contract operations"
            width={618}
            height={527}
            sizes="(max-width: 900px) 100vw, 560px"
            className={styles.artwork}
            priority
          />
        </div>
      </div>

      <section aria-label="Platform highlights" className={styles.featuresRow}>
        {FEATURES.map(({ label, Icon }) => (
          <div key={label} className={styles.featureItem}>
            <Icon size={20} className={styles.featureIcon} aria-hidden="true" />
            <span>{label}</span>
          </div>
        ))}
      </section>
    </PublicShell>
  );
}
