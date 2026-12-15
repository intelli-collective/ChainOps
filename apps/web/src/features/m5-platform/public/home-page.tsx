import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Database, GitFork, ShieldCheck, Workflow } from "lucide-react";
import { HeroLoop } from "./hero-loop";
import { BENEFITS, CAPABILITIES, INTEGRATIONS, WORKFLOW_STEPS } from "./landing-content";
import styles from "./landing.module.css";
import { PublicShell } from "./public-shell";

const ASSURANCES = [
  { label: "Open source friendly", Icon: GitFork },
  { label: "EVM compatible networks", Icon: Database },
  { label: "Governed deployments", Icon: ShieldCheck },
  { label: "End-to-end traceability", Icon: Workflow },
] as const;

export function HomePageView() {
  return (
    <PublicShell active="product" bleed>
      <section className={styles.hero} aria-labelledby="hero-heading">
        <div className={styles.heroCopy}>
          <h1 id="hero-heading" className={styles.heroHeading}>
            <span className={styles.verb1}>Build.</span>
            <span className={styles.verb2}>Validate.</span>
            <span className={styles.verb3}>Deploy.</span>
            <span className={styles.verb4}>Monitor.</span>
          </h1>
          <p className={styles.heroLead}>
            ChainOps connects your GitHub repository to automated validation, governed deployment
            and live monitoring for Solidity smart contracts.
          </p>
          <div className={styles.heroActions}>
            <Link href="/sign-up" className={styles.primaryButton}>
              Get started
              <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
            <Link href="/workflow" className={styles.outlineButton}>
              See the workflow
            </Link>
          </div>
        </div>
        <div className={styles.heroArt}>
          <HeroLoop />
        </div>
        <ul className={styles.assurances} aria-label="Platform highlights">
          {ASSURANCES.map(({ label, Icon }) => (
            <li key={label}>
              <Icon size={18} aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.trailSection} aria-labelledby="trail-heading">
        <div className={styles.sectionHead}>
          <h2 id="trail-heading" className={styles.sectionHeading}>
            One path from commit to production.
          </h2>
          <p className={styles.sectionLead}>
            Every release follows the same six steps, and each step leaves a record.
          </p>
        </div>
        <ol className={styles.trail}>
          {WORKFLOW_STEPS.map((step) => (
            <li key={step.title} className={styles.trailStep}>
              <span className={styles.trailNode} aria-hidden="true" />
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.capSection} aria-labelledby="cap-heading">
        <div className={styles.capIntro}>
          <h2 id="cap-heading" className={styles.sectionHeading}>
            Everything a contract release needs.
          </h2>
          <p className={styles.sectionLead}>
            Pipelines, security checks, approvals, deployment, a registry and monitoring, in one
            platform.
          </p>
        </div>
        <div className={styles.capList}>
          {CAPABILITIES.map((item, index) => (
            <details key={item.title} className={styles.cap} open={index === 0}>
              <summary>
                <span className={styles.capTitle}>{item.title}</span>
                <span className={styles.capSummary}>{item.summary}</span>
              </summary>
              <p className={styles.capDetail}>{item.detail}</p>
            </details>
          ))}
        </div>
      </section>

      <section className={styles.benefits} aria-label="Benefits">
        {BENEFITS.map((benefit) => (
          <div key={benefit.title} className={styles.benefit}>
            <h3>{benefit.title}</h3>
            <p>{benefit.description}</p>
          </div>
        ))}
      </section>

      <section className={styles.integrations} aria-labelledby="int-heading">
        <h2 id="int-heading" className={styles.integrationsHeading}>
          Works with the tools you already use
        </h2>
        <ul className={styles.logoRow}>
          {INTEGRATIONS.map((item) => (
            <li key={item.name}>
              <Image
                src={item.logo}
                alt=""
                width={item.width}
                height={item.height}
                className={styles.logo}
              />
              {item.name}
            </li>
          ))}
          <li>
            <Workflow size={22} aria-hidden="true" />
            Other EVM networks
          </li>
        </ul>
      </section>

      <section className={styles.closing} aria-labelledby="closing-heading">
        <h2 id="closing-heading" className={styles.closingHeading}>
          Ship your next release with a record behind it.
        </h2>
        <div className={styles.heroActions}>
          <Link href="/sign-up" className={styles.primaryButton}>
            Get started
            <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
          <Link href="/docs" className={styles.outlineButton}>
            Read the docs
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
