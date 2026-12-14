import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import styles from "./public-pages.module.css";

export type PublicPageKey = "product" | "workflow" | "security" | "docs";

const NAV_ITEMS: ReadonlyArray<{
  readonly key: PublicPageKey;
  readonly label: string;
  readonly href: string;
}> = [
  { key: "product", label: "Product", href: "/" },
  { key: "workflow", label: "Workflow", href: "/workflow" },
  { key: "security", label: "Security", href: "/security" },
  { key: "docs", label: "Docs", href: "/docs" },
];

export function PublicShell({
  active,
  children,
}: {
  readonly active: PublicPageKey;
  readonly children: ReactNode;
}) {
  return (
    <div className={styles.page}>
      <a href="#main-content" className={styles.skipLink}>
        Skip to content
      </a>
      <div className={active !== "product" ? styles.headerBarDivided : undefined}>
        <header className={styles.header}>
          <Link href="/" className={styles.brand}>
            <Image src="/chainops-brand.png" alt="ChainOps" width={165} height={51} priority />
          </Link>

          <nav className={styles.nav} aria-label="Public navigation">
            {NAV_ITEMS.map((item) => {
              const isCurrent = item.key === active;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={isCurrent ? "page" : undefined}
                  className={`${styles.navLink} ${isCurrent ? styles.navLinkActive : ""}`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className={styles.actions}>
            <Link href="/sign-in" className={styles.signInLink}>
              Sign in
            </Link>
            <Link href="/sign-up" className={styles.ctaButton}>
              Get Started
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </header>
      </div>

      <main id="main-content" className={styles.main}>
        {children}
      </main>
    </div>
  );
}
